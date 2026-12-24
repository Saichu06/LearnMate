package com.learnmate.service;

import com.learnmate.config.AppProperties;
import com.learnmate.dto.CategoryDetectionResult;
import com.learnmate.dto.LearningCategory;
import com.learnmate.dto.NoteAnalysisRequest;
import com.learnmate.dto.NoteAnalysisResponse;
import com.learnmate.dto.StructuredNotesDto;
import com.learnmate.dto.TranscriptValidationRequest;
import com.learnmate.dto.TranscriptValidationResponse;
import com.learnmate.integration.GeminiClient;
import com.learnmate.integration.GeminiResponseParser;
import com.learnmate.integration.PromptTemplateRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Core orchestration service for Phase 2B Gemini learning analysis.
 * Coordinates transcript normalization, TTL response caching, category detection,
 * multi-chunk synthesis for long transcripts, and strict response validation.
 */
@Service
public class NoteAnalysisService {

    private static final Logger log = LoggerFactory.getLogger(NoteAnalysisService.class);

    private final TranscriptService transcriptService;
    private final TranscriptChunkingService chunkingService;
    private final CategoryDetectionService categoryDetectionService;
    private final PromptTemplateRegistry promptRegistry;
    private final GeminiClient geminiClient;
    private final GeminiResponseParser responseParser;
    private final AppProperties appProperties;

    private final Map<String, CachedAnalysisEntry> analysisCache = new ConcurrentHashMap<>();

    public NoteAnalysisService(
            TranscriptService transcriptService,
            TranscriptChunkingService chunkingService,
            CategoryDetectionService categoryDetectionService,
            PromptTemplateRegistry promptRegistry,
            GeminiClient geminiClient,
            GeminiResponseParser responseParser,
            AppProperties appProperties
    ) {
        this.transcriptService = transcriptService;
        this.chunkingService = chunkingService;
        this.categoryDetectionService = categoryDetectionService;
        this.promptRegistry = promptRegistry;
        this.geminiClient = geminiClient;
        this.responseParser = responseParser;
        this.appProperties = appProperties;
    }

    /**
     * Analyzes an educational YouTube transcript using Gemini and returns validated structured notes.
     */
    public NoteAnalysisResponse analyze(NoteAnalysisRequest request) {
        long startNanos = System.nanoTime();

        // 1. Validate & chronologically normalize transcript segments
        TranscriptValidationResponse normalized = transcriptService.validateAndNormalize(
                new TranscriptValidationRequest(
                        request.videoId(),
                        request.videoUrl(),
                        request.title(),
                        request.language(),
                        request.source(),
                        request.segments()
                )
        );

        // 2. Check TTL cache to avoid duplicate Gemini API calls for identical inputs
        String cacheKey = buildCacheKey(
                normalized.videoId(),
                request.selectedCategory(),
                normalized.normalizedSegments().toString()
        );
        NoteAnalysisResponse cached = lookupCache(cacheKey);
        if (cached != null) {
            log.info("Serving cached Gemini analysis for videoId={}", normalized.videoId());
            return markAsCached(cached);
        }

        // 3. Detect or respect user-selected category
        CategoryDetectionResult categoryResult = categoryDetectionService.detectCategory(
                normalized.title(),
                request.description(),
                request.selectedCategory(),
                normalized.normalizedSegments()
        );
        LearningCategory targetCategory = categoryResult.primaryCategory();

        // 4. Chunk transcript if needed and synthesize structured notes
        List<String> chunks = chunkingService.chunkTranscript(normalized.normalizedSegments());
        String transcriptForFinalPrompt;
        if (chunks.size() == 1) {
            transcriptForFinalPrompt = chunks.get(0);
        } else {
            transcriptForFinalPrompt = summarizeChunksForSynthesis(chunks, targetCategory);
        }

        PromptTemplateRegistry.CategoryTemplate template = promptRegistry.getTemplate(targetCategory);
        String systemInstruction = promptRegistry.buildAnalysisSystemInstruction(targetCategory);
        String userPrompt = promptRegistry.buildAnalysisUserPrompt(
                normalized.title(),
                request.description(),
                targetCategory,
                transcriptForFinalPrompt
        );

        String rawModelJson = geminiClient.generateStructuredJson(systemInstruction, userPrompt);
        StructuredNotesDto notes = responseParser.parseStructuredNotes(rawModelJson);

        long elapsedMs = Math.max(1L, (System.nanoTime() - startNanos) / 1_000_000L);

        NoteAnalysisResponse response = new NoteAnalysisResponse(
                new NoteAnalysisResponse.VideoMetadataDto(
                        normalized.videoId(),
                        normalized.title(),
                        normalized.videoUrl(),
                        normalized.language(),
                        normalized.source(),
                        normalized.totalDurationSeconds(),
                        normalized.formattedDuration(),
                        normalized.segmentCount(),
                        normalized.wordCount()
                ),
                categoryResult,
                notes,
                new NoteAnalysisResponse.AnalysisMetadataDto(
                        appProperties.gemini().model(),
                        template.templateId(),
                        chunks.size(),
                        false,
                        elapsedMs,
                        Instant.now()
                )
        );

        storeInCache(cacheKey, response);
        return response;
    }

    private String summarizeChunksForSynthesis(List<String> chunks, LearningCategory category) {
        log.info("Transcript exceeds chunk threshold; running multi-chunk synthesis (chunks={})", chunks.size());
        String digestSystem = promptRegistry.buildChunkDigestSystemInstruction(category);
        StringBuilder combinedDigests = new StringBuilder();

        for (int i = 0; i < chunks.size(); i++) {
            String chunkPrompt = "Chunk " + (i + 1) + " of " + chunks.size() + ":\n" + chunks.get(i);
            String digestJson = geminiClient.generateStructuredJson(digestSystem, chunkPrompt);
            combinedDigests.append("=== CHUNK ").append(i + 1).append(" DIGEST ===\n")
                    .append(digestJson)
                    .append("\n\n");
        }
        return combinedDigests.toString().trim();
    }

    private NoteAnalysisResponse lookupCache(String key) {
        long ttl = appProperties.gemini().cacheTtlSeconds();
        if (ttl <= 0) {
            return null;
        }
        CachedAnalysisEntry entry = analysisCache.get(key);
        if (entry == null) {
            return null;
        }
        if (Instant.now().isAfter(entry.expiresAt())) {
            analysisCache.remove(key);
            return null;
        }
        return entry.response();
    }

    private void storeInCache(String key, NoteAnalysisResponse response) {
        long ttl = appProperties.gemini().cacheTtlSeconds();
        if (ttl <= 0) {
            return;
        }
        if (analysisCache.size() > 100) {
            Instant now = Instant.now();
            analysisCache.entrySet().removeIf(entry -> now.isAfter(entry.getValue().expiresAt()));
        }
        analysisCache.put(key, new CachedAnalysisEntry(response, Instant.now().plusSeconds(ttl)));
    }

    private NoteAnalysisResponse markAsCached(NoteAnalysisResponse original) {
        NoteAnalysisResponse.AnalysisMetadataDto meta = original.analysisMetadata();
        return new NoteAnalysisResponse(
                original.videoMetadata(),
                original.categoryDetection(),
                original.notes(),
                new NoteAnalysisResponse.AnalysisMetadataDto(
                        meta.model(),
                        meta.promptTemplate(),
                        meta.chunkCount(),
                        true,
                        0L,
                        meta.analyzedAt()
                )
        );
    }

    private String buildCacheKey(String videoId, String selectedCategory, String normalizedContent) {
        String normalizedCategory = (selectedCategory == null || selectedCategory.isBlank())
                ? "AUTO"
                : LearningCategory.fromLabel(selectedCategory)
                        .map(Enum::name)
                        .orElseGet(() -> selectedCategory.trim().toLowerCase());
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            String raw = videoId + "|" + normalizedCategory
                    + "|" + appProperties.gemini().model() + "|" + normalizedContent;
            byte[] hash = digest.digest(raw.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            return videoId + "|" + normalizedCategory + "|" + normalizedContent.hashCode();
        }
    }

    private record CachedAnalysisEntry(NoteAnalysisResponse response, Instant expiresAt) {
    }
}
