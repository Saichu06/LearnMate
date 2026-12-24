package com.learnmate.service;

import com.learnmate.dto.CategoryDetectionResult;
import com.learnmate.dto.LearningCategory;
import com.learnmate.dto.TranscriptSegmentDto;
import com.learnmate.exception.InvalidTranscriptException;
import com.learnmate.integration.GeminiClient;
import com.learnmate.integration.GeminiResponseParser;
import com.learnmate.integration.PromptTemplateRegistry;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Determines the learning category of an educational YouTube video.
 * Always respects an explicit user-selected category rather than silently overriding it.
 */
@Service
public class CategoryDetectionService {

    private static final int DETECTION_EXCERPT_CHARS = 3500;

    private final GeminiClient geminiClient;
    private final PromptTemplateRegistry promptRegistry;
    private final GeminiResponseParser responseParser;
    private final TranscriptChunkingService chunkingService;

    public CategoryDetectionService(
            GeminiClient geminiClient,
            PromptTemplateRegistry promptRegistry,
            GeminiResponseParser responseParser,
            TranscriptChunkingService chunkingService
    ) {
        this.geminiClient = geminiClient;
        this.promptRegistry = promptRegistry;
        this.responseParser = responseParser;
        this.chunkingService = chunkingService;
    }

    /**
     * Resolves the learning category using either the user's manual selection or Gemini classification
     * based on video title, optional description, and transcript excerpt.
     */
    public CategoryDetectionResult detectCategory(
            String title,
            String description,
            String selectedCategory,
            List<TranscriptSegmentDto> normalizedSegments
    ) {
        if (selectedCategory != null && !selectedCategory.isBlank()) {
            LearningCategory manual = LearningCategory.fromLabel(selectedCategory)
                    .orElseThrow(() -> new InvalidTranscriptException(
                            "Unsupported selectedCategory: '" + selectedCategory + "'."
                    ));

            return new CategoryDetectionResult(
                    manual,
                    "User-selected",
                    List.of(),
                    "Category explicitly selected by the user; automatic override skipped.",
                    1.0,
                    false,
                    true
            );
        }

        String excerpt = chunkingService.buildExcerpt(normalizedSegments, DETECTION_EXCERPT_CHARS);
        String systemInstruction = promptRegistry.buildCategoryDetectionSystemInstruction();
        String userPrompt = promptRegistry.buildCategoryDetectionUserPrompt(title, description, excerpt);

        String rawJson = geminiClient.generateStructuredJson(systemInstruction, userPrompt);
        return responseParser.parseCategoryDetection(rawJson);
    }
}
