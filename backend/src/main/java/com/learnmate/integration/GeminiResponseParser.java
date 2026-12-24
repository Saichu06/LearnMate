package com.learnmate.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.learnmate.dto.CategoryDetectionResult;
import com.learnmate.dto.LearningCategory;
import com.learnmate.dto.StructuredNotesDto;
import com.learnmate.exception.GeminiApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * Parses and validates raw JSON text returned by Gemini into strongly typed LearnMate DTOs.
 * Rejects malformed or incomplete model output with {@link GeminiApiException} (HTTP 502)
 * so broken structures are never returned to the Chrome extension.
 */
@Component
public class GeminiResponseParser {

    private static final double UNCERTAINTY_THRESHOLD = 0.60;
    private static final String DEFAULT_SUPPLEMENTARY_DISCLAIMER =
            "AI-generated supplementary explanation — not directly stated in transcript";

    private final ObjectMapper objectMapper;

    public GeminiResponseParser(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    /**
     * Parses and validates a Gemini category classification JSON response.
     */
    public CategoryDetectionResult parseCategoryDetection(String rawJson) {
        JsonNode root = parseJsonObject(rawJson, "category detection");

        String rawPrimary = root.path("primaryCategory").asText("");
        LearningCategory primary = LearningCategory.fromLabel(rawPrimary).orElse(LearningCategory.OTHER);
        boolean recognized = LearningCategory.fromLabel(rawPrimary).isPresent();

        String subcategory = sanitizeText(root.path("subcategory").asText("General"));
        if (subcategory.isBlank()) {
            subcategory = "General";
        }

        List<LearningCategory> secondary = new ArrayList<>();
        JsonNode secondaryNode = root.path("secondaryCategories");
        if (secondaryNode.isArray()) {
            for (JsonNode item : secondaryNode) {
                LearningCategory.fromLabel(item.asText(""))
                        .filter(cat -> cat != primary && !secondary.contains(cat))
                        .ifPresent(secondary::add);
            }
        }

        double rawConfidence = root.path("confidenceScore").isNumber()
                ? root.path("confidenceScore").asDouble()
                : 0.0;
        double clampedConfidence = Math.max(0.0, Math.min(1.0, rawConfidence));

        boolean modelUncertain = root.path("uncertain").asBoolean(false);
        boolean uncertain = modelUncertain || !recognized || clampedConfidence < UNCERTAINTY_THRESHOLD;

        String explanation = sanitizeText(root.path("explanation").asText(""));
        if (explanation.isBlank()) {
            explanation = uncertain
                    ? "Topic classification is uncertain based on the available video metadata and transcript."
                    : "Classified based on video title and transcript content.";
        }

        return new CategoryDetectionResult(
                primary,
                subcategory,
                List.copyOf(secondary),
                explanation,
                Math.round(clampedConfidence * 100.0) / 100.0,
                uncertain,
                false
        );
    }

    /**
     * Parses and validates a Gemini structured learning notes JSON response.
     */
    public StructuredNotesDto parseStructuredNotes(String rawJson) {
        JsonNode root = parseJsonObject(rawJson, "structured notes");

        String summary = sanitizeText(root.path("summary").asText(""));
        if (summary.isBlank()) {
            throw new GeminiApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Gemini response was incomplete: missing required summary."
            );
        }

        List<StructuredNotesDto.LearningConceptDto> keyConcepts = parseKeyConcepts(root.path("keyConcepts"));
        List<String> importantPoints = parseStringList(root.path("importantPoints"));
        List<StructuredNotesDto.TopicSectionDto> topicSections = parseTopicSections(root.path("topicSections"));
        List<StructuredNotesDto.LearningExampleDto> examples = parseExamples(root.path("examples"));
        List<StructuredNotesDto.ImportantTimestampDto> timestamps = parseTimestamps(root.path("importantTimestamps"));
        List<String> relatedReferences = parseStringList(root.path("relatedReferences"));
        List<StructuredNotesDto.RevisionQuestionDto> revisionQuestions = parseRevisionQuestions(root.path("revisionQuestions"));
        List<StructuredNotesDto.SupplementaryExplanationDto> supplementary =
                parseSupplementary(root.path("supplementaryExplanations"));

        if (keyConcepts.isEmpty() && importantPoints.isEmpty() && topicSections.isEmpty()) {
            throw new GeminiApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Gemini response did not contain usable structured learning sections."
            );
        }

        return new StructuredNotesDto(
                summary,
                keyConcepts,
                importantPoints,
                topicSections,
                examples,
                timestamps,
                relatedReferences,
                revisionQuestions,
                supplementary
        );
    }

    private JsonNode parseJsonObject(String rawJson, String context) {
        if (rawJson == null || rawJson.isBlank()) {
            throw new GeminiApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Received empty JSON payload from Gemini during " + context + "."
            );
        }

        String cleaned = stripCodeFences(rawJson);
        try {
            JsonNode node = objectMapper.readTree(cleaned);
            if (node == null || !node.isObject()) {
                throw new GeminiApiException(
                        HttpStatus.BAD_GATEWAY,
                        "Gemini returned a non-object JSON payload during " + context + "."
                );
            }
            return node;
        } catch (GeminiApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new GeminiApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Failed to parse Gemini JSON output during " + context + ".",
                    ex
            );
        }
    }

    private String stripCodeFences(String raw) {
        String trimmed = raw.trim();
        if (trimmed.startsWith("```")) {
            int firstNewline = trimmed.indexOf('\n');
            if (firstNewline > 0) {
                trimmed = trimmed.substring(firstNewline + 1);
            }
            if (trimmed.endsWith("```")) {
                trimmed = trimmed.substring(0, trimmed.length() - 3);
            }
        }
        return trimmed.trim();
    }

    private List<StructuredNotesDto.LearningConceptDto> parseKeyConcepts(JsonNode node) {
        List<StructuredNotesDto.LearningConceptDto> list = new ArrayList<>();
        if (!node.isArray()) return list;
        for (JsonNode item : node) {
            String name = sanitizeText(item.path("name").asText(""));
            String explanation = sanitizeText(item.path("explanation").asText(""));
            if (!name.isBlank() && !explanation.isBlank()) {
                boolean grounded = item.path("groundedInTranscript").asBoolean(true);
                list.add(new StructuredNotesDto.LearningConceptDto(name, explanation, grounded));
            }
        }
        return List.copyOf(list);
    }

    private List<StructuredNotesDto.TopicSectionDto> parseTopicSections(JsonNode node) {
        List<StructuredNotesDto.TopicSectionDto> list = new ArrayList<>();
        if (!node.isArray()) return list;
        for (JsonNode item : node) {
            String heading = sanitizeText(item.path("heading").asText(""));
            List<String> items = parseStringList(item.path("items"));
            if (!heading.isBlank() && !items.isEmpty()) {
                list.add(new StructuredNotesDto.TopicSectionDto(heading, items));
            }
        }
        return List.copyOf(list);
    }

    private List<StructuredNotesDto.LearningExampleDto> parseExamples(JsonNode node) {
        List<StructuredNotesDto.LearningExampleDto> list = new ArrayList<>();
        if (!node.isArray()) return list;
        for (JsonNode item : node) {
            String title = sanitizeText(item.path("title").asText(""));
            String description = sanitizeText(item.path("description").asText(""));
            if (!title.isBlank() || !description.isBlank()) {
                String code = item.path("codeSnippet").isNull() ? null : sanitizeNullable(item.path("codeSnippet").asText(null));
                String ts = item.path("timestamp").isNull() ? null : sanitizeNullable(item.path("timestamp").asText(null));
                list.add(new StructuredNotesDto.LearningExampleDto(
                        title.isBlank() ? "Example" : title,
                        description,
                        code,
                        ts
                ));
            }
        }
        return List.copyOf(list);
    }

    private List<StructuredNotesDto.ImportantTimestampDto> parseTimestamps(JsonNode node) {
        List<StructuredNotesDto.ImportantTimestampDto> list = new ArrayList<>();
        if (!node.isArray()) return list;
        for (JsonNode item : node) {
            String ts = sanitizeText(item.path("timestamp").asText(""));
            String topic = sanitizeText(item.path("topic").asText(""));
            String summary = sanitizeText(item.path("summary").asText(""));
            Double startSeconds = item.path("startSeconds").isNumber() ? item.path("startSeconds").asDouble() : null;
            if (!ts.isBlank() && (!topic.isBlank() || !summary.isBlank())) {
                list.add(new StructuredNotesDto.ImportantTimestampDto(ts, startSeconds, topic, summary));
            }
        }
        return List.copyOf(list);
    }

    private List<StructuredNotesDto.RevisionQuestionDto> parseRevisionQuestions(JsonNode node) {
        List<StructuredNotesDto.RevisionQuestionDto> list = new ArrayList<>();
        if (!node.isArray()) return list;
        for (JsonNode item : node) {
            String q = sanitizeText(item.path("question").asText(""));
            String hint = sanitizeText(item.path("answerHint").asText(""));
            if (!q.isBlank()) {
                list.add(new StructuredNotesDto.RevisionQuestionDto(q, hint));
            }
        }
        return List.copyOf(list);
    }

    private List<StructuredNotesDto.SupplementaryExplanationDto> parseSupplementary(JsonNode node) {
        List<StructuredNotesDto.SupplementaryExplanationDto> list = new ArrayList<>();
        if (!node.isArray()) return list;
        for (JsonNode item : node) {
            String topic = sanitizeText(item.path("topic").asText(""));
            String explanation = sanitizeText(item.path("explanation").asText(""));
            String disclaimer = sanitizeText(item.path("disclaimer").asText(""));
            if (!topic.isBlank() && !explanation.isBlank()) {
                list.add(new StructuredNotesDto.SupplementaryExplanationDto(
                        topic,
                        explanation,
                        disclaimer.isBlank() ? DEFAULT_SUPPLEMENTARY_DISCLAIMER : disclaimer
                ));
            }
        }
        return List.copyOf(list);
    }

    private List<String> parseStringList(JsonNode node) {
        List<String> list = new ArrayList<>();
        if (!node.isArray()) return list;
        for (JsonNode item : node) {
            String text = sanitizeText(item.asText(""));
            if (!text.isBlank()) {
                list.add(text);
            }
        }
        return List.copyOf(list);
    }

    private String sanitizeText(String raw) {
        return raw == null ? "" : raw.trim();
    }

    private String sanitizeNullable(String raw) {
        if (raw == null || raw.isBlank() || "null".equalsIgnoreCase(raw.trim())) {
            return null;
        }
        return raw.trim();
    }
}
