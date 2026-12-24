package com.learnmate.service;

import com.learnmate.dto.TranscriptSegmentDto;
import com.learnmate.dto.TranscriptValidationRequest;
import com.learnmate.dto.TranscriptValidationResponse;
import com.learnmate.exception.InvalidTranscriptException;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Business service responsible for validating, normalizing, and chronologically ordering
 * extracted or manually provided YouTube transcripts prior to future AI analysis.
 */
@Service
public class TranscriptService {

    private static final int PREVIEW_MAX_LENGTH = 400;

    /**
     * Validates and normalizes transcript segments: trims text, filters empty entries,
     * sorts chronologically by {@code startSeconds}, and calculates duration and word counts.
     *
     * @param request validated transcript payload
     * @return normalized transcript summary and ordered segments
     * @throws InvalidTranscriptException if no non-empty segments remain after normalization
     */
    public TranscriptValidationResponse validateAndNormalize(TranscriptValidationRequest request) {
        List<TranscriptSegmentDto> normalized = request.segments().stream()
                .map(segment -> new TranscriptSegmentDto(
                        roundSeconds(segment.startSeconds()),
                        segment.durationSeconds() == null ? 0.0 : roundSeconds(segment.durationSeconds()),
                        normalizeWhitespace(segment.text())
                ))
                .filter(segment -> !segment.text().isEmpty())
                .sorted(Comparator.comparingDouble(TranscriptSegmentDto::startSeconds))
                .toList();

        if (normalized.isEmpty()) {
            throw new InvalidTranscriptException("Transcript contains no usable text segments after normalization");
        }

        double totalDurationSeconds = computeTotalDurationSeconds(normalized);
        String combinedText = normalized.stream()
                .map(TranscriptSegmentDto::text)
                .collect(Collectors.joining(" "));

        int wordCount = countWords(combinedText);
        String previewText = buildPreview(combinedText);
        String resolvedLanguage = (request.language() == null || request.language().isBlank())
                ? "unknown"
                : request.language().trim();
        String resolvedSource = (request.source() == null || request.source().isBlank())
                ? "youtube_captions"
                : request.source().trim();

        return new TranscriptValidationResponse(
                request.videoId().trim(),
                request.videoUrl().trim(),
                request.title().trim(),
                resolvedLanguage,
                resolvedSource,
                normalized.size(),
                wordCount,
                roundSeconds(totalDurationSeconds),
                formatDuration(totalDurationSeconds),
                normalized,
                previewText
        );
    }

    /**
     * Formats seconds into {@code MM:SS} or {@code HH:MM:SS}.
     */
    public String formatDuration(double totalSeconds) {
        long rounded = Math.max(0L, Math.round(totalSeconds));
        long hours = rounded / 3600;
        long minutes = (rounded % 3600) / 60;
        long seconds = rounded % 60;

        if (hours > 0) {
            return String.format("%d:%02d:%02d", hours, minutes, seconds);
        }
        return String.format("%02d:%02d", minutes, seconds);
    }

    private double computeTotalDurationSeconds(List<TranscriptSegmentDto> segments) {
        double maxEnd = 0.0;
        for (TranscriptSegmentDto segment : segments) {
            double duration = segment.durationSeconds() == null ? 0.0 : segment.durationSeconds();
            double end = segment.startSeconds() + duration;
            if (end > maxEnd) {
                maxEnd = end;
            }
        }
        return maxEnd;
    }

    private String normalizeWhitespace(String raw) {
        return raw == null ? "" : raw.replaceAll("\\s+", " ").trim();
    }

    private int countWords(String text) {
        if (text.isBlank()) {
            return 0;
        }
        return text.trim().split("\\s+").length;
    }

    private String buildPreview(String text) {
        if (text.length() <= PREVIEW_MAX_LENGTH) {
            return text;
        }
        return text.substring(0, PREVIEW_MAX_LENGTH).trim() + "...";
    }

    private double roundSeconds(double value) {
        return Math.round(value * 1000.0) / 1000.0;
    }
}
