package com.learnmate.dto;

import java.util.List;

/**
 * Normalized transcript metadata and chronologically ordered segments returned by the backend.
 */
public record TranscriptValidationResponse(
        String videoId,
        String videoUrl,
        String title,
        String language,
        String source,
        int segmentCount,
        int wordCount,
        double totalDurationSeconds,
        String formattedDuration,
        List<TranscriptSegmentDto> normalizedSegments,
        String previewText
) {
}
