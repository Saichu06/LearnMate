package com.learnmate.service;

import com.learnmate.config.AppProperties;
import com.learnmate.dto.TranscriptSegmentDto;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

/**
 * Formats normalized transcript segments with readable timestamps and splits large transcripts
 * into segment-aligned chunks bounded by {@code learnmate.gemini.max-chunk-chars}.
 */
@Service
public class TranscriptChunkingService {

    private final AppProperties appProperties;
    private final TranscriptService transcriptService;

    public TranscriptChunkingService(
            AppProperties appProperties,
            TranscriptService transcriptService
    ) {
        this.appProperties = appProperties;
        this.transcriptService = transcriptService;
    }

    /**
     * Formats and splits transcript segments into one or more chronologically ordered text chunks
     * without breaking individual caption segments mid-line.
     */
    public List<String> chunkTranscript(List<TranscriptSegmentDto> normalizedSegments) {
        int maxChunkChars = appProperties.gemini().maxChunkChars();
        List<String> chunks = new ArrayList<>();
        StringBuilder current = new StringBuilder();

        for (TranscriptSegmentDto segment : normalizedSegments) {
            String line = "[" + transcriptService.formatDuration(segment.startSeconds()) + "] " + segment.text() + "\n";

            if (!current.isEmpty() && current.length() + line.length() > maxChunkChars) {
                chunks.add(current.toString().trim());
                current.setLength(0);
            }
            current.append(line);
        }

        if (!current.isEmpty()) {
            chunks.add(current.toString().trim());
        }

        return List.copyOf(chunks);
    }

    /**
     * Builds a bounded excerpt from the start of the formatted transcript for fast category detection.
     */
    public String buildExcerpt(List<TranscriptSegmentDto> normalizedSegments, int maxChars) {
        StringBuilder sb = new StringBuilder();
        for (TranscriptSegmentDto segment : normalizedSegments) {
            String line = "[" + transcriptService.formatDuration(segment.startSeconds()) + "] " + segment.text() + "\n";
            if (sb.length() + line.length() > maxChars) {
                break;
            }
            sb.append(line);
        }
        return sb.toString().trim();
    }
}
