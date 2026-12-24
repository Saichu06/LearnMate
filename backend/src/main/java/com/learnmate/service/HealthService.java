package com.learnmate.service;

import com.learnmate.config.AppProperties;
import com.learnmate.dto.HealthStatusResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Instant;

/**
 * Service responsible for assembling application health status metadata.
 */
@Service
public class HealthService {

    private final AppProperties appProperties;
    private final String applicationName;

    public HealthService(
            AppProperties appProperties,
            @Value("${spring.application.name:learnmate-backend}") String applicationName
    ) {
        this.appProperties = appProperties;
        this.applicationName = applicationName;
    }

    /**
     * Returns the current backend service health status without exposing sensitive configuration.
     *
     * @return current {@link HealthStatusResponse}
     */
    public HealthStatusResponse getHealthStatus() {
        return new HealthStatusResponse(
                "UP",
                applicationName,
                appProperties.version(),
                appProperties.environment(),
                appProperties.gemini().isConfigured(),
                Instant.now()
        );
    }
}
