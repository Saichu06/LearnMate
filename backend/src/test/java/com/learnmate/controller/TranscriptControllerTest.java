package com.learnmate.controller;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class TranscriptControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void validateTranscriptReturnsNormalizedPayload() throws Exception {
        String payload = """
                {
                  "videoId": "abc123XYZ",
                  "videoUrl": "https://www.youtube.com/watch?v=abc123XYZ",
                  "title": "Spring Boot Dependency Injection",
                  "language": "en",
                  "source": "youtube_captions",
                  "segments": [
                    { "startSeconds": 20.0, "durationSeconds": 5.0, "text": "Constructor injection is recommended" },
                    { "startSeconds": 2.5, "durationSeconds": 4.0, "text": "Welcome to Spring Boot" }
                  ]
                }
                """;

        mockMvc.perform(post("/api/v1/transcripts/validate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.videoId").value("abc123XYZ"))
                .andExpect(jsonPath("$.data.segmentCount").value(2))
                .andExpect(jsonPath("$.data.totalDurationSeconds").value(25.0))
                .andExpect(jsonPath("$.data.formattedDuration").value("00:25"))
                .andExpect(jsonPath("$.data.normalizedSegments[0].startSeconds").value(2.5))
                .andExpect(jsonPath("$.data.normalizedSegments[1].startSeconds").value(20.0));
    }

    @Test
    void rejectsEmptySegmentsAndInvalidVideoMetadataWithValidationErrors() throws Exception {
        String invalidPayload = """
                {
                  "videoId": "bad",
                  "videoUrl": "https://example.com/not-youtube",
                  "title": "",
                  "source": "invalid_source",
                  "segments": []
                }
                """;

        mockMvc.perform(post("/api/v1/transcripts/validate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.validationErrors.videoId").isNotEmpty())
                .andExpect(jsonPath("$.validationErrors.videoUrl").isNotEmpty())
                .andExpect(jsonPath("$.validationErrors.title").isNotEmpty())
                .andExpect(jsonPath("$.validationErrors.source").isNotEmpty())
                .andExpect(jsonPath("$.validationErrors.segments").isNotEmpty());
    }

    @Test
    void rejectsNegativeTimestampWithValidationError() throws Exception {
        String negativeTimestampPayload = """
                {
                  "videoId": "abc123XYZ",
                  "videoUrl": "https://www.youtube.com/watch?v=abc123XYZ",
                  "title": "Operating Systems Processes",
                  "source": "manual",
                  "segments": [
                    { "startSeconds": -5.0, "durationSeconds": 2.0, "text": "Invalid timestamp" }
                  ]
                }
                """;

        mockMvc.perform(post("/api/v1/transcripts/validate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(negativeTimestampPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.validationErrors['segments[0].startSeconds']").isNotEmpty());
    }

    @Test
    void rejectsMalformedJsonWithStructuredBadRequest() throws Exception {
        mockMvc.perform(post("/api/v1/transcripts/validate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{ malformed json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Malformed or unreadable JSON request body"));
    }
}
