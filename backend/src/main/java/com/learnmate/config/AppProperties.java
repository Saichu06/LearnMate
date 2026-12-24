package com.learnmate.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.util.List;

/**
 * Strongly typed application properties bound from the {@code learnmate.*} namespace.
 * Secrets (such as Gemini API keys) must always be injected via environment variables or gitignored .env.
 */
@Validated
@ConfigurationProperties(prefix = "learnmate")
public record AppProperties(
        @NotBlank String version,
        @NotBlank String environment,
        @Valid CorsProperties cors,
        @Valid GeminiProperties gemini
) {

    /**
     * CORS configuration properties for local Chrome extension development.
     */
    public record CorsProperties(
            @NotEmpty List<String> allowedOriginPatterns,
            @NotEmpty List<String> allowedMethods,
            @NotEmpty List<String> allowedHeaders,
            boolean allowCredentials,
            @Min(0) long maxAgeSeconds
    ) {
    }

    /**
     * Environment-driven Gemini API configuration for AI transcript analysis.
     */
    public record GeminiProperties(
            String apiKey,
            @NotBlank String model,
            @NotBlank String baseUrl,
            @Min(1000) int timeoutMs,
            @Min(2000) int maxChunkChars,
            @DecimalMin("0.0") @DecimalMax("2.0") double temperature,
            @Min(0) long cacheTtlSeconds
    ) {
        /**
         * Indicates whether a non-blank Gemini API key is configured in the environment.
         */
        public boolean isConfigured() {
            return apiKey != null && !apiKey.isBlank();
        }
    }
}
