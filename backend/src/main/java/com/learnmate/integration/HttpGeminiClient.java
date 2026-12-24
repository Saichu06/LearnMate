package com.learnmate.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.learnmate.config.AppProperties;
import com.learnmate.exception.GeminiApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

/**
 * HTTP implementation of {@link GeminiClient} targeting the official Google Gemini REST API
 * ({@code POST /v1beta/models/{model}:generateContent}).
 *
 * Security: API keys are passed via the {@code x-goog-api-key} header and are NEVER logged.
 * Privacy: Raw transcript content is NEVER logged.
 */
@Component
public class HttpGeminiClient implements GeminiClient {

    private static final Logger log = LoggerFactory.getLogger(HttpGeminiClient.class);

    private final RestClient restClient;
    private final AppProperties appProperties;

    public HttpGeminiClient(
            @Qualifier("geminiRestClient") RestClient restClient,
            AppProperties appProperties
    ) {
        this.restClient = restClient;
        this.appProperties = appProperties;
    }

    @Override
    public String generateStructuredJson(String systemInstruction, String userPrompt) {
        AppProperties.GeminiProperties gemini = appProperties.gemini();
        if (!gemini.isConfigured()) {
            throw new GeminiApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Gemini API key is not configured on the backend. Set GEMINI_API_KEY in the server environment."
            );
        }

        Map<String, Object> requestBody = Map.of(
                "system_instruction", Map.of(
                        "parts", List.of(Map.of("text", systemInstruction))
                ),
                "contents", List.of(
                        Map.of(
                                "role", "user",
                                "parts", List.of(Map.of("text", userPrompt))
                        )
                ),
                "generationConfig", Map.of(
                        "responseMimeType", "application/json",
                        "temperature", gemini.temperature()
                )
        );

        String model = gemini.model();
        log.info("Calling Gemini model={} (promptChars={})", model, userPrompt.length());

        try {
            JsonNode response = restClient.post()
                    .uri("/v1beta/models/{model}:generateContent", model)
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("x-goog-api-key", gemini.apiKey().trim())
                    .body(requestBody)
                    .retrieve()
                    .body(JsonNode.class);

            return extractCandidateText(response);
        } catch (HttpClientErrorException.TooManyRequests ex) {
            log.warn("Gemini API rate limit hit for model={}", model);
            throw new GeminiApiException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Gemini API rate limit exceeded. Please wait a moment and retry.",
                    ex
            );
        } catch (HttpClientErrorException.Unauthorized | HttpClientErrorException.Forbidden ex) {
            log.error("Gemini API authentication/authorization failure (status={})", ex.getStatusCode().value());
            throw new GeminiApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Gemini API rejected the configured credentials. Verify GEMINI_API_KEY on the backend.",
                    ex
            );
        } catch (HttpClientErrorException ex) {
            log.error("Gemini API client error (status={})", ex.getStatusCode().value());
            throw new GeminiApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Gemini API rejected the analysis request (HTTP " + ex.getStatusCode().value() + ").",
                    ex
            );
        } catch (HttpServerErrorException ex) {
            log.error("Gemini API upstream server error (status={})", ex.getStatusCode().value());
            throw new GeminiApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Gemini AI provider encountered a temporary error. Please retry.",
                    ex
            );
        } catch (ResourceAccessException ex) {
            log.error("Gemini API network/timeout error for model={}", model);
            throw new GeminiApiException(
                    HttpStatus.GATEWAY_TIMEOUT,
                    "Gemini API request timed out or could not be reached. Please retry.",
                    ex
            );
        }
    }

    private String extractCandidateText(JsonNode root) {
        if (root == null || root.isNull()) {
            throw new GeminiApiException(HttpStatus.BAD_GATEWAY, "Empty response received from Gemini API.");
        }

        JsonNode candidates = root.path("candidates");
        if (!candidates.isArray() || candidates.isEmpty()) {
            String blockReason = root.path("promptFeedback").path("blockReason").asText("");
            String msg = blockReason.isBlank()
                    ? "Gemini API returned no candidate output."
                    : "Gemini API blocked the response (reason: " + blockReason + ").";
            throw new GeminiApiException(HttpStatus.BAD_GATEWAY, msg);
        }

        JsonNode parts = candidates.get(0).path("content").path("parts");
        if (!parts.isArray() || parts.isEmpty()) {
            throw new GeminiApiException(HttpStatus.BAD_GATEWAY, "Gemini API candidate contained no text parts.");
        }

        StringBuilder combined = new StringBuilder();
        for (JsonNode part : parts) {
            String text = part.path("text").asText("");
            if (!text.isBlank()) {
                combined.append(text);
            }
        }

        String result = combined.toString().trim();
        if (result.isEmpty()) {
            throw new GeminiApiException(HttpStatus.BAD_GATEWAY, "Gemini API returned blank text output.");
        }
        return result;
    }
}
