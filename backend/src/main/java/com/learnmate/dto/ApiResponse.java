package com.learnmate.dto;

import java.time.Instant;

/**
 * Standardized response envelope for successful LearnMate REST API responses.
 *
 * @param <T> payload type returned in {@code data}
 */
public record ApiResponse<T>(
        boolean success,
        String message,
        T data,
        Instant timestamp
) {

    /**
     * Factory helper for building a standard success response with a message and payload.
     */
    public static <T> ApiResponse<T> ok(String message, T data) {
        return new ApiResponse<>(true, message, data, Instant.now());
    }
}
