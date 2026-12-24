package com.learnmate.integration;

/**
 * Abstraction for invoking the Google Gemini API to generate structured JSON outputs.
 * Isolated behind an interface so unit and integration tests can mock provider responses
 * without consuming real API quota.
 */
public interface GeminiClient {

    /**
     * Sends a system instruction and user prompt to Gemini and returns the raw JSON text response.
     *
     * @param systemInstruction grounding and schema instructions
     * @param userPrompt        transcript and metadata prompt
     * @return raw JSON string returned by the model
     */
    String generateStructuredJson(String systemInstruction, String userPrompt);
}
