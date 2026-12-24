package com.learnmate.service;

import com.learnmate.dto.TranscriptSegmentDto;
import com.learnmate.dto.TranscriptValidationRequest;
import com.learnmate.dto.TranscriptValidationResponse;
import com.learnmate.exception.InvalidTranscriptException;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class TranscriptServiceTest {

    private final TranscriptService transcriptService = new TranscriptService();

    @Test
    void sortsSegmentsChronologicallyAndComputesMetadata() {
        TranscriptValidationRequest request = new TranscriptValidationRequest(
                "dQw4w9WgXcQ",
                "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "Binary Search Explained",
                "en",
                "youtube_captions",
                List.of(
                        new TranscriptSegmentDto(45.5, 4.5, "  Second   part  of explanation "),
                        new TranscriptSegmentDto(10.0, 5.2, "Introduction to binary search"),
                        new TranscriptSegmentDto(125.0, 10.0, "Time complexity is logarithmic")
                )
        );

        TranscriptValidationResponse response = transcriptService.validateAndNormalize(request);

        assertThat(response.segmentCount()).isEqualTo(3);
        assertThat(response.normalizedSegments())
                .extracting(TranscriptSegmentDto::startSeconds)
                .containsExactly(10.0, 45.5, 125.0);
        assertThat(response.normalizedSegments().get(1).text())
                .isEqualTo("Second part of explanation");
        assertThat(response.totalDurationSeconds()).isEqualTo(135.0);
        assertThat(response.formattedDuration()).isEqualTo("02:15");
        assertThat(response.wordCount()).isEqualTo(12);
        assertThat(response.previewText()).startsWith("Introduction to binary search");
    }

    @Test
    void formatsHourLongDurationsProperly() {
        assertThat(transcriptService.formatDuration(3665)).isEqualTo("1:01:05");
        assertThat(transcriptService.formatDuration(65)).isEqualTo("01:05");
    }

    @Test
    void throwsInvalidTranscriptExceptionWhenNoUsableSegmentsRemain() {
        TranscriptValidationRequest request = new TranscriptValidationRequest(
                "abc123XYZ",
                "https://www.youtube.com/watch?v=abc123XYZ",
                "Empty Video",
                "en",
                "manual",
                List.of(new TranscriptSegmentDto(0.0, 1.0, "   \n\t  "))
        );

        assertThatThrownBy(() -> transcriptService.validateAndNormalize(request))
                .isInstanceOf(InvalidTranscriptException.class)
                .hasMessageContaining("no usable text segments");
    }
}
