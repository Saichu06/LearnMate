package com.learnmate.controller;

import com.learnmate.dto.ApiResponse;
import com.learnmate.dto.HealthStatusResponse;
import com.learnmate.service.HealthService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST controller exposing operational health-check endpoints for the LearnMate extension and local tooling.
 */
@RestController
@RequestMapping("/api/v1/health")
public class HealthController {

    private final HealthService healthService;

    public HealthController(HealthService healthService) {
        this.healthService = healthService;
    }

    /**
     * Returns the current backend health status wrapped in the standard API response envelope.
     *
     * @return HTTP 200 response containing {@link HealthStatusResponse}
     */
    @GetMapping
    public ResponseEntity<ApiResponse<HealthStatusResponse>> getHealth() {
        HealthStatusResponse status = healthService.getHealthStatus();
        return ResponseEntity.ok(ApiResponse.ok("LearnMate backend is running", status));
    }
}
