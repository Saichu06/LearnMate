package com.learnmate.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.learnmate.config.AppProperties;
import com.learnmate.dto.CategoryDetectionResult;
import com.learnmate.dto.LearningCategory;
import com.learnmate.dto.TranscriptSegmentDto;
import com.learnmate.exception.InvalidTranscriptException;
import com.learnmate.integration.GeminiClient;
import com.learnmate.integration.GeminiResponseParser;
import com.learnmate.integration.PromptTemplateRegistry;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class CategoryDetectionServiceTest {

    private final GeminiClient geminiClient = Mockito.mock(GeminiClient.class);
    private final PromptTemplateRegistry registry = new PromptTemplateRegistry();
    private final GeminiResponseParser parser = new GeminiResponseParser(new ObjectMapper());
    private final AppProperties props = new AppProperties(
            "0.2.0-SNAPSHOT",
            "test",
            new AppProperties.CorsProperties(List.of("*"), List.of("GET"), List.of("*"), false, 0),
            new AppProperties.GeminiProperties("test-key", "gemini-2.5-flash", "https://example.com", 10000, 18000, 0.2, 60)
    );
    private final TranscriptChunkingService chunkingService =
            new TranscriptChunkingService(props, new TranscriptService());
    private final CategoryDetectionService service =
            new CategoryDetectionService(geminiClient, registry, parser, chunkingService);

    @Test
    void respectsExplicitUserSelectedCategoryWithoutCallingGemini() {
        List<TranscriptSegmentDto> segments = List.of(
                new TranscriptSegmentDto(0.0, 5.0, "Today we learn Spring Boot controllers.")
        );

        CategoryDetectionResult result = service.detectCategory(
                "Spring Boot Intro",
                null,
                "Spring Boot",
                segments
        );

        assertThat(result.primaryCategory()).isEqualTo(LearningCategory.SPRING_BOOT);
        assertThat(result.userSelected()).isTrue();
        assertThat(result.uncertain()).isFalse();
        assertThat(result.confidenceScore()).isEqualTo(1.0);
        verifyNoInteractions(geminiClient);
    }

    @Test
    void acceptsDataStructuresAndAlgorithmsAliasAsDsa() {
        CategoryDetectionResult result = service.detectCategory(
                "Merge Sort",
                null,
                "Data Structures and Algorithms",
                List.of(new TranscriptSegmentDto(0.0, 4.0, "Divide and conquer sorting."))
        );

        assertThat(result.primaryCategory()).isEqualTo(LearningCategory.DSA);
        assertThat(result.userSelected()).isTrue();
    }

    @Test
    void rejectsUnsupportedManualCategory() {
        assertThatThrownBy(() -> service.detectCategory(
                "Title",
                null,
                "Cooking 101",
                List.of(new TranscriptSegmentDto(0.0, 2.0, "Recipe"))
        )).isInstanceOf(InvalidTranscriptException.class);
    }

    @Test
    void invokesGeminiWhenNoManualCategoryProvided() {
        when(geminiClient.generateStructuredJson(anyString(), anyString())).thenReturn("""
                {
                  "primaryCategory": "Operating Systems",
                  "subcategory": "Deadlocks",
                  "secondaryCategories": [],
                  "explanation": "Explains Coffman conditions for deadlock.",
                  "confidenceScore": 0.94,
                  "uncertain": false
                }
                """);

        CategoryDetectionResult result = service.detectCategory(
                "Deadlocks in OS",
                "Mutual exclusion and circular wait",
                null,
                List.of(new TranscriptSegmentDto(0.0, 5.0, "There are four necessary conditions for deadlock."))
        );

        assertThat(result.primaryCategory()).isEqualTo(LearningCategory.OPERATING_SYSTEMS);
        assertThat(result.userSelected()).isFalse();
        assertThat(result.confidenceScore()).isEqualTo(0.94);
        verify(geminiClient).generateStructuredJson(anyString(), anyString());
    }
}
