package com.learnmate.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown when Gemini API configuration, connectivity, rate limiting, or model response parsing fails.
 */
public class GeminiApiException extends LearnMateException {

    public GeminiApiException(HttpStatus status, String message) {
        super(status, message);
    }

    public GeminiApiException(HttpStatus status, String message, Throwable cause) {
        super(status, message, cause);
    }
}
