package com.learnmate.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Request payload for validating and normalizing an extracted or manually provided YouTube transcript.
 */
public record TranscriptValidationRequest(
        @NotBlank(message = "videoId is required")
        @Pattern(
                regexp = "^[A-Za-z0-9_-]{6,20}$",
                message = "videoId must be a valid YouTube video identifier"
        )
        String videoId,

        @NotBlank(message = "videoUrl is required")
        @Pattern(
                regexp = "^https?://(www\\.|m\\.)?(youtube\\.com|youtu\\.be)/.*$",
                message = "videoUrl must be a valid YouTube URL"
        )
        String videoUrl,

        @NotBlank(message = "title is required")
        @Size(max = 300, message = "title must not exceed 300 characters")
        String title,

        @Size(max = 32, message = "language must not exceed 32 characters")
        String language,

        @Pattern(
                regexp = "^(youtube_captions|youtube_dom|manual)$",
                message = "source must be one of youtube_captions, youtube_dom, or manual"
        )
        String source,

        @NotEmpty(message = "Transcript must contain at least one segment")
        @Valid
        List<TranscriptSegmentDto> segments
) {
}
