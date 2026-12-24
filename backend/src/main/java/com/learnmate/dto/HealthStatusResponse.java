package com.learnmate.dto;

import java.time.Instant;

/**
 * Payload describing the operational health and readiness of the LearnMate backend.
 */
public record HealthStatusResponse(
        String status,
        String service,
        String version,
        String environment,
        boolean geminiConfigured,
        Instant timestamp
) {
}
