package com.learnmate.controller;

import com.learnmate.dto.ApiResponse;
import com.learnmate.dto.TranscriptValidationRequest;
import com.learnmate.dto.TranscriptValidationResponse;
import com.learnmate.service.TranscriptService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST controller exposing transcript validation and normalization endpoints.
 * Note: Per LearnMate privacy rules, clients only invoke this endpoint when the user
 * explicitly submits a transcript for server-side validation or future AI analysis.
 */
@RestController
@RequestMapping("/api/v1/transcripts")
public class TranscriptController {

    private final TranscriptService transcriptService;

    public TranscriptController(TranscriptService transcriptService) {
        this.transcriptService = transcriptService;
    }

    /**
     * Validates and chronologically normalizes a YouTube transcript payload.
     *
     * @param request validated transcript payload
     * @return HTTP 200 response wrapped in {@link ApiResponse}
     */
    @PostMapping("/validate")
    public ResponseEntity<ApiResponse<TranscriptValidationResponse>> validateTranscript(
            @Valid @RequestBody TranscriptValidationRequest request
    ) {
        TranscriptValidationResponse normalized = transcriptService.validateAndNormalize(request);
        return ResponseEntity.ok(ApiResponse.ok("Transcript validated and normalized", normalized));
    }
}
