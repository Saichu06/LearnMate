package com.learnmate.dto;

import java.time.Instant;

/**
 * Complete structured response payload for {@code POST /api/v1/notes/analyze}.
 */
public record NoteAnalysisResponse(
        VideoMetadataDto videoMetadata,
        CategoryDetectionResult categoryDetection,
        StructuredNotesDto notes,
        AnalysisMetadataDto analysisMetadata
) {

    public record VideoMetadataDto(
            String videoId,
            String title,
            String videoUrl,
            String language,
            String source,
            double totalDurationSeconds,
            String formattedDuration,
            int segmentCount,
            int wordCount
    ) {
    }

    public record AnalysisMetadataDto(
            String model,
            String promptTemplate,
            int chunkCount,
            boolean cached,
            long processingTimeMs,
            Instant analyzedAt
    ) {
    }
}
