package com.learnmate.dto;

import java.util.List;

/**
 * Common category-agnostic structured learning notes schema generated from a YouTube transcript.
 * Distinguishes transcript-grounded content from {@code supplementaryExplanations}.
 */
public record StructuredNotesDto(
        String summary,
        List<LearningConceptDto> keyConcepts,
        List<String> importantPoints,
        List<TopicSectionDto> topicSections,
        List<LearningExampleDto> examples,
        List<ImportantTimestampDto> importantTimestamps,
        List<String> relatedReferences,
        List<RevisionQuestionDto> revisionQuestions,
        List<SupplementaryExplanationDto> supplementaryExplanations
) {

    public record LearningConceptDto(
            String name,
            String explanation,
            boolean groundedInTranscript
    ) {
    }

    public record TopicSectionDto(
            String heading,
            List<String> items
    ) {
    }

    public record LearningExampleDto(
            String title,
            String description,
            String codeSnippet,
            String timestamp
    ) {
    }

    public record ImportantTimestampDto(
            String timestamp,
            Double startSeconds,
            String topic,
            String summary
    ) {
    }

    public record RevisionQuestionDto(
            String question,
            String answerHint
    ) {
    }

    public record SupplementaryExplanationDto(
            String topic,
            String explanation,
            String disclaimer
    ) {
    }
}
