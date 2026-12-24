package com.learnmate.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.learnmate.dto.CategoryDetectionResult;
import com.learnmate.dto.LearningCategory;
import com.learnmate.dto.StructuredNotesDto;
import com.learnmate.exception.GeminiApiException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class GeminiResponseParserTest {

    private final GeminiResponseParser parser = new GeminiResponseParser(new ObjectMapper());

    @Test
    void parsesValidCategoryDetectionAndHandlesLowConfidenceAsUncertain() {
        String highConfidence = """
                ```json
                {
                  "primaryCategory": "DBMS",
                  "subcategory": "Indexing & B+ Trees",
                  "secondaryCategories": ["DSA"],
                  "explanation": "Discusses B+ Tree database indexing and disk pages.",
                  "confidenceScore": 0.92,
                  "uncertain": false
                }
                ```
                """;

        CategoryDetectionResult result = parser.parseCategoryDetection(highConfidence);
        assertThat(result.primaryCategory()).isEqualTo(LearningCategory.DBMS);
        assertThat(result.subcategory()).isEqualTo("Indexing & B+ Trees");
        assertThat(result.secondaryCategories()).containsExactly(LearningCategory.DSA);
        assertThat(result.confidenceScore()).isEqualTo(0.92);
        assertThat(result.uncertain()).isFalse();
        assertThat(result.userSelected()).isFalse();

        String lowConfidence = """
                {
                  "primaryCategory": "UnknownTopic",
                  "subcategory": "General",
                  "secondaryCategories": [],
                  "explanation": "Ambiguous content",
                  "confidenceScore": 0.35,
                  "uncertain": false
                }
                """;

        CategoryDetectionResult uncertainResult = parser.parseCategoryDetection(lowConfidence);
        assertThat(uncertainResult.primaryCategory()).isEqualTo(LearningCategory.OTHER);
        assertThat(uncertainResult.uncertain()).isTrue();
    }

    @Test
    void parsesValidStructuredNotesPayload() {
        String validJson = """
                {
                  "summary": "Explains TCP three-way handshake and reliable delivery.",
                  "keyConcepts": [
                    { "name": "SYN-ACK", "explanation": "Server acknowledges client SYN.", "groundedInTranscript": true }
                  ],
                  "importantPoints": ["TCP guarantees ordered delivery"],
                  "topicSections": [
                    { "heading": "Protocols", "items": ["TCP", "IP"] }
                  ],
                  "examples": [
                    { "title": "Handshake Flow", "description": "SYN -> SYN-ACK -> ACK", "codeSnippet": null, "timestamp": "01:20" }
                  ],
                  "importantTimestamps": [
                    { "timestamp": "01:20", "startSeconds": 80, "topic": "Three-way handshake", "summary": "Walkthrough of SYN, SYN-ACK, ACK" }
                  ],
                  "relatedReferences": ["RFC 9293"],
                  "revisionQuestions": [
                    { "question": "Why does TCP use three steps?", "answerHint": "Synchronizes sequence numbers in both directions." }
                  ],
                  "supplementaryExplanations": [
                    { "topic": "UDP Contrast", "explanation": "UDP skips the handshake.", "disclaimer": "AI-generated supplementary explanation — not directly stated in transcript" }
                  ]
                }
                """;

        StructuredNotesDto notes = parser.parseStructuredNotes(validJson);
        assertThat(notes.summary()).contains("TCP three-way handshake");
        assertThat(notes.keyConcepts()).hasSize(1);
        assertThat(notes.topicSections()).hasSize(1);
        assertThat(notes.importantTimestamps()).hasSize(1);
        assertThat(notes.supplementaryExplanations()).hasSize(1);
    }

    @Test
    void rejectsMalformedOrIncompleteModelResponsesWithBadGateway() {
        assertThatThrownBy(() -> parser.parseStructuredNotes("not json at all"))
                .isInstanceOf(GeminiApiException.class)
                .extracting(ex -> ((GeminiApiException) ex).getStatus())
                .isEqualTo(HttpStatus.BAD_GATEWAY);

        assertThatThrownBy(() -> parser.parseStructuredNotes("{\"summary\": \"\"}"))
                .isInstanceOf(GeminiApiException.class)
                .hasMessageContaining("missing required summary");

        assertThatThrownBy(() -> parser.parseStructuredNotes("{\"summary\": \"Only summary\"}"))
                .isInstanceOf(GeminiApiException.class)
                .hasMessageContaining("usable structured learning sections");
    }
}
