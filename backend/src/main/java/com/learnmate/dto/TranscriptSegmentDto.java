package com.learnmate.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * Represents a single timestamped caption segment from a YouTube transcript.
 */
public record TranscriptSegmentDto(
        @NotNull(message = "startSeconds is required")
        @Min(value = 0, message = "startSeconds must be non-negative")
        Double startSeconds,

        @Min(value = 0, message = "durationSeconds must be non-negative")
        Double durationSeconds,

        @NotBlank(message = "Segment text must not be blank")
        String text
) {
}
