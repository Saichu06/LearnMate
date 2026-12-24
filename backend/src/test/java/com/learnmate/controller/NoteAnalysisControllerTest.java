package com.learnmate.controller;

import com.learnmate.exception.GeminiApiException;
import com.learnmate.integration.GeminiClient;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class NoteAnalysisControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private GeminiClient geminiClient;

    private static final String MOCK_NOTES_JSON = """
            {
              "summary": "Covers Spring Boot dependency injection using constructor injection.",
              "keyConcepts": [
                { "name": "Constructor Injection", "explanation": "Dependencies are injected via constructor parameters.", "groundedInTranscript": true }
              ],
              "importantPoints": ["Prefer constructor injection for immutability"],
              "topicSections": [
                { "heading": "Annotations", "items": ["@Service", "@RestController"] }
              ],
              "examples": [],
              "importantTimestamps": [
                { "timestamp": "00:10", "startSeconds": 10, "topic": "Constructor Injection", "summary": "Why constructor injection is recommended" }
              ],
              "relatedReferences": [],
              "revisionQuestions": [
                { "question": "Why prefer constructor injection?", "answerHint": "Supports final fields and easier unit testing." }
              ],
              "supplementaryExplanations": []
            }
            """;

    @Test
    void analyzesNotesWithManualCategoryAndServesSecondCallFromCache() throws Exception {
        reset(geminiClient);
        when(geminiClient.generateStructuredJson(anyString(), anyString())).thenReturn(MOCK_NOTES_JSON);

        String payload = """
                {
                  "videoId": "sbCache1234",
                  "videoUrl": "https://www.youtube.com/watch?v=sbCache1234",
                  "title": "Spring Boot Dependency Injection",
                  "selectedCategory": "Spring Boot",
                  "language": "en",
                  "source": "youtube_captions",
                  "segments": [
                    { "startSeconds": 10.0, "durationSeconds": 6.0, "text": "Constructor injection is recommended in Spring Boot." }
                  ]
                }
                """;

        mockMvc.perform(post("/api/v1/notes/analyze")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.categoryDetection.primaryCategory").value("Spring Boot"))
                .andExpect(jsonPath("$.data.categoryDetection.userSelected").value(true))
                .andExpect(jsonPath("$.data.notes.summary").isNotEmpty())
                .andExpect(jsonPath("$.data.notes.topicSections[0].heading").value("Annotations"))
                .andExpect(jsonPath("$.data.analysisMetadata.promptTemplate").value("spring-boot-v1"))
                .andExpect(jsonPath("$.data.analysisMetadata.cached").value(false));

        // Second identical request should hit TTL cache without calling Gemini again
        mockMvc.perform(post("/api/v1/notes/analyze")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.analysisMetadata.cached").value(true));

        verify(geminiClient, times(1)).generateStructuredJson(anyString(), anyString());
    }

    @Test
    void returns429WhenGeminiRateLimitExceeded() throws Exception {
        reset(geminiClient);
        when(geminiClient.generateStructuredJson(anyString(), anyString()))
                .thenThrow(new GeminiApiException(HttpStatus.TOO_MANY_REQUESTS, "Gemini API rate limit exceeded."));

        String payload = """
                {
                  "videoId": "rateLim1234",
                  "videoUrl": "https://www.youtube.com/watch?v=rateLim1234",
                  "title": "Rate Limit Video",
                  "selectedCategory": "DSA",
                  "source": "manual",
                  "segments": [
                    { "startSeconds": 0.0, "durationSeconds": 5.0, "text": "Binary search runs in O(log n)." }
                  ]
                }
                """;

        mockMvc.perform(post("/api/v1/notes/analyze")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.status").value(429))
                .andExpect(jsonPath("$.message").value("Gemini API rate limit exceeded."));
    }

    @Test
    void returns502WhenGeminiReturnsMalformedJson() throws Exception {
        reset(geminiClient);
        when(geminiClient.generateStructuredJson(anyString(), anyString())).thenReturn("{ broken json");

        String payload = """
                {
                  "videoId": "badJson1234",
                  "videoUrl": "https://www.youtube.com/watch?v=badJson1234",
                  "title": "Malformed Output Video",
                  "selectedCategory": "DBMS",
                  "source": "manual",
                  "segments": [
                    { "startSeconds": 0.0, "durationSeconds": 5.0, "text": "ACID stands for atomicity, consistency, isolation, durability." }
                  ]
                }
                """;

        mockMvc.perform(post("/api/v1/notes/analyze")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.status").value(502));
    }

    @Test
    void rejectsInvalidAnalysisRequestWith400ValidationErrors() throws Exception {
        String invalidPayload = """
                {
                  "videoId": "x",
                  "videoUrl": "https://example.com/nope",
                  "title": "",
                  "segments": []
                }
                """;

        mockMvc.perform(post("/api/v1/notes/analyze")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.validationErrors.videoId").isNotEmpty())
                .andExpect(jsonPath("$.validationErrors.videoUrl").isNotEmpty())
                .andExpect(jsonPath("$.validationErrors.title").isNotEmpty())
                .andExpect(jsonPath("$.validationErrors.segments").isNotEmpty());
    }
}
