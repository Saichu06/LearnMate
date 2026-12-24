package com.learnmate.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.learnmate.config.AppProperties;
import com.learnmate.dto.NoteAnalysisRequest;
import com.learnmate.dto.NoteAnalysisResponse;
import com.learnmate.dto.TranscriptSegmentDto;
import com.learnmate.integration.GeminiClient;
import com.learnmate.integration.GeminiResponseParser;
import com.learnmate.integration.PromptTemplateRegistry;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class TranscriptChunkingServiceTest {

    private final AppProperties smallChunkProps = new AppProperties(
            "0.2.0-SNAPSHOT",
            "test",
            new AppProperties.CorsProperties(List.of("*"), List.of("POST"), List.of("*"), false, 0),
            new AppProperties.GeminiProperties("key", "gemini-2.5-flash", "https://example.com", 10000, 2000, 0.2, 300)
    );

    private final TranscriptService transcriptService = new TranscriptService();
    private final TranscriptChunkingService chunkingService =
            new TranscriptChunkingService(smallChunkProps, transcriptService);

    @Test
    void splitsLargeTranscriptIntoMultipleSegmentAlignedChunksAndSynthesizes() {
        List<TranscriptSegmentDto> segments = new ArrayList<>();
        for (int i = 0; i < 40; i++) {
            segments.add(new TranscriptSegmentDto(
                    i * 10.0,
                    10.0,
                    "Segment " + i + " explaining database indexing, B+ trees, page splits, and query planning in detail."
            ));
        }

        List<String> chunks = chunkingService.chunkTranscript(segments);
        assertThat(chunks.size()).isGreaterThan(1);
        assertThat(chunks.get(0)).startsWith("[00:00]");

        GeminiClient mockGemini = Mockito.mock(GeminiClient.class);
        when(mockGemini.generateStructuredJson(anyString(), anyString())).thenReturn(
                "{\"chunkSummary\":\"chunk\",\"keyPoints\":[\"point\"],\"timestamps\":[]}",
                "{\"chunkSummary\":\"chunk\",\"keyPoints\":[\"point\"],\"timestamps\":[]}",
                """
                {
                  "summary": "Synthesized multi-chunk DBMS notes.",
                  "keyConcepts": [{"name": "B+ Tree", "explanation": "Balanced index tree", "groundedInTranscript": true}],
                  "importantPoints": ["Supports range queries"],
                  "topicSections": [{"heading": "Indexing", "items": ["B+ Trees"]}],
                  "examples": [],
                  "importantTimestamps": [],
                  "relatedReferences": [],
                  "revisionQuestions": [],
                  "supplementaryExplanations": []
                }
                """
        );

        PromptTemplateRegistry registry = new PromptTemplateRegistry();
        GeminiResponseParser parser = new GeminiResponseParser(new ObjectMapper());
        CategoryDetectionService catService =
                new CategoryDetectionService(mockGemini, registry, parser, chunkingService);
        NoteAnalysisService analysisService = new NoteAnalysisService(
                transcriptService,
                chunkingService,
                catService,
                registry,
                mockGemini,
                parser,
                smallChunkProps
        );

        NoteAnalysisRequest req1 = new NoteAnalysisRequest(
                "chunkVid01",
                "https://www.youtube.com/watch?v=chunkVid01",
                "Long DBMS Lecture",
                null,
                "DBMS",
                "en",
                "youtube_captions",
                segments
        );

        NoteAnalysisResponse res1 = analysisService.analyze(req1);
        assertThat(res1.analysisMetadata().chunkCount()).isEqualTo(chunks.size());
        assertThat(res1.analysisMetadata().cached()).isFalse();
        // 2 chunk digest calls + 1 final synthesis call = 3 Gemini calls
        verify(mockGemini, times(chunks.size() + 1)).generateStructuredJson(anyString(), anyString());

        // Alias normalization check: same video with "Database Management Systems" hits cache!
        NoteAnalysisRequest reqAlias = new NoteAnalysisRequest(
                "chunkVid01",
                "https://www.youtube.com/watch?v=chunkVid01",
                "Long DBMS Lecture",
                null,
                "Database Management Systems",
                "en",
                "youtube_captions",
                segments
        );
        NoteAnalysisResponse res2 = analysisService.analyze(reqAlias);
        assertThat(res2.analysisMetadata().cached()).isTrue();
        verify(mockGemini, times(chunks.size() + 1)).generateStructuredJson(anyString(), anyString());
    }
}
