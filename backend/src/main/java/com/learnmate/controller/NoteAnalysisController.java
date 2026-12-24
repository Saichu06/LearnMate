package com.learnmate.controller;

import com.learnmate.dto.ApiResponse;
import com.learnmate.dto.NoteAnalysisRequest;
import com.learnmate.dto.NoteAnalysisResponse;
import com.learnmate.service.NoteAnalysisService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST controller exposing Gemini-powered educational note analysis endpoints.
 */
@RestController
@RequestMapping("/api/v1/notes")
public class NoteAnalysisController {

    private final NoteAnalysisService noteAnalysisService;

    public NoteAnalysisController(NoteAnalysisService noteAnalysisService) {
        this.noteAnalysisService = noteAnalysisService;
    }

    /**
     * Analyzes an extracted or manual YouTube transcript and returns category-aware structured notes.
     *
     * @param request validated video metadata, transcript segments, and optional category override
     * @return HTTP 200 response wrapped in {@link ApiResponse}
     */
    @PostMapping("/analyze")
    public ResponseEntity<ApiResponse<NoteAnalysisResponse>> analyzeNotes(
            @Valid @RequestBody NoteAnalysisRequest request
    ) {
        NoteAnalysisResponse analysis = noteAnalysisService.analyze(request);
        return ResponseEntity.ok(ApiResponse.ok("Learning notes generated successfully", analysis));
    }
}
