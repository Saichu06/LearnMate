package com.learnmate.controller;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class HealthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void getHealthReturnsStandardSuccessEnvelope() throws Exception {
        mockMvc.perform(get("/api/v1/health")
                        .header("Origin", "chrome-extension://abcdefghijklmnop")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "chrome-extension://abcdefghijklmnop"))
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.message").value("LearnMate backend is running"))
                .andExpect(jsonPath("$.data.status").value("UP"))
                .andExpect(jsonPath("$.data.service").value("learnmate-backend"))
                .andExpect(jsonPath("$.data.version").value("0.2.0-SNAPSHOT"))
                .andExpect(jsonPath("$.data.environment").value("local"))
                .andExpect(jsonPath("$.data.geminiConfigured").isBoolean())
                .andExpect(jsonPath("$.timestamp").isNotEmpty());
    }

    @Test
    void unknownEndpointReturnsStructuredNotFoundError() throws Exception {
        mockMvc.perform(get("/api/v1/non-existent")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("Not Found"))
                .andExpect(jsonPath("$.path").value("/api/v1/non-existent"))
                .andExpect(jsonPath("$.timestamp").isNotEmpty());
    }
}
