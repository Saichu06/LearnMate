package com.learnmate.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.Map;

/**
 * Standardized error response payload returned by {@link com.learnmate.exception.GlobalExceptionHandler}.
 */
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record ApiErrorResponse(
        boolean success,
        int status,
        String error,
        String message,
        String path,
        Map<String, String> validationErrors,
        Instant timestamp
) {

    /**
     * Builds an error response without field-level validation details.
     */
    public static ApiErrorResponse of(int status, String error, String message, String path) {
        return new ApiErrorResponse(false, status, error, message, path, null, Instant.now());
    }

    /**
     * Builds an error response including field-level validation failures.
     */
    public static ApiErrorResponse withValidationErrors(
            int status,
            String error,
            String message,
            String path,
            Map<String, String> validationErrors
    ) {
        return new ApiErrorResponse(false, status, error, message, path, validationErrors, Instant.now());
    }
}
