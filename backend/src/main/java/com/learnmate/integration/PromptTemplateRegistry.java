package com.learnmate.integration;

import com.learnmate.dto.LearningCategory;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.Map;

/**
 * Centralized registry of category-specific prompt templates, grounding rules,
 * category detection prompts, and multi-chunk transcript synthesis prompts.
 */
@Component
public class PromptTemplateRegistry {

    private final Map<LearningCategory, CategoryTemplate> templates = new EnumMap<>(LearningCategory.class);

    public PromptTemplateRegistry() {
        templates.put(LearningCategory.DSA, new CategoryTemplate(
                "dsa-v1",
                """
                Focus specifically on Data Structures and Algorithms (DSA) elements present in the transcript.
                Populate topicSections using only sections supported by the transcript:
                - "Algorithms"
                - "Data Structures"
                - "Problem-Solving Patterns"
                - "Time & Space Complexity"
                - "Edge Cases"
                Include code examples ONLY if explicitly shown or dictated in the transcript.
                Include related problem references ONLY if explicitly mentioned in the transcript.
                """
        ));

        templates.put(LearningCategory.LOW_LEVEL_DESIGN, new CategoryTemplate(
                "lld-v1",
                """
                Focus specifically on Low-Level Design (LLD) elements present in the transcript.
                Populate topicSections using only sections supported by the transcript:
                - "Design Principles & SOLID"
                - "Design Patterns"
                - "Classes & Interfaces"
                - "Relationships & UML Concepts"
                - "Architectural Decisions & Trade-offs"
                Include implementation examples ONLY if discussed in the transcript.
                """
        ));

        templates.put(LearningCategory.SPRING_BOOT, new CategoryTemplate(
                "spring-boot-v1",
                """
                Focus specifically on Spring Boot elements present in the transcript.
                Populate topicSections using only sections supported by the transcript:
                - "Spring Concepts"
                - "Annotations"
                - "Dependency Injection & Configuration"
                - "REST APIs"
                - "JPA & Data Concepts"
                - "Security Concepts"
                Include code snippets and practical examples ONLY if explicitly covered in the transcript.
                """
        ));

        templates.put(LearningCategory.APTITUDE, new CategoryTemplate(
                "aptitude-v1",
                """
                Focus specifically on Quantitative / Logical Aptitude elements present in the transcript.
                Populate topicSections using only sections supported by the transcript:
                - "Topic & Question Types"
                - "Formulas"
                - "Shortcuts & Tricks"
                - "Alternative Solving Approaches"
                - "Common Mistakes"
                Place solved examples in the examples array with step-by-step descriptions grounded in the transcript.
                """
        ));

        templates.put(LearningCategory.DBMS, new CategoryTemplate(
                "dbms-v1",
                """
                Focus specifically on Database Management Systems (DBMS) elements present in the transcript.
                Populate topicSections using only sections supported by the transcript:
                - "Database Concepts"
                - "SQL Queries"
                - "Normalization"
                - "Indexing"
                - "Transactions & ACID Properties"
                Include SQL examples ONLY if explicitly presented in the transcript.
                """
        ));

        templates.put(LearningCategory.COMPUTER_NETWORKS, new CategoryTemplate(
                "computer-networks-v1",
                """
                Focus specifically on Computer Networks elements present in the transcript.
                Populate topicSections using only sections supported by the transcript:
                - "Protocols"
                - "OSI / TCP-IP Layers"
                - "Networking Concepts"
                - "Important Comparisons"
                Include practical examples ONLY if discussed in the transcript.
                """
        ));

        templates.put(LearningCategory.OPERATING_SYSTEMS, new CategoryTemplate(
                "operating-systems-v1",
                """
                Focus specifically on Operating Systems (OS) elements present in the transcript.
                Populate topicSections using only sections supported by the transcript:
                - "Processes & Threads"
                - "CPU Scheduling"
                - "Synchronization"
                - "Deadlocks"
                - "Memory Management"
                - "Important Algorithms"
                """
        ));

        templates.put(LearningCategory.SYSTEM_DESIGN, new CategoryTemplate(
                "system-design-v1",
                """
                Focus specifically on System Design (High-Level Design) elements present in the transcript.
                Populate topicSections using only sections supported by the transcript:
                - "Architecture & Core Components"
                - "APIs & Data Flow"
                - "Scalability & Load Balancing"
                - "Caching Strategy"
                - "Database & Storage Decisions"
                - "Trade-offs & Bottlenecks"
                """
        ));

        templates.put(LearningCategory.OTHER, new CategoryTemplate(
                "general-educational-v1",
                """
                Generate clean, well-structured educational notes tailored to the subject matter in the transcript.
                Populate topicSections with logical headings that reflect the actual structure of the video.
                """
        ));
    }

    public CategoryTemplate getTemplate(LearningCategory category) {
        return templates.getOrDefault(category, templates.get(LearningCategory.OTHER));
    }

    public String buildCategoryDetectionSystemInstruction() {
        return """
                You are an educational content classifier for LearnMate.
                Classify the video into ONE primaryCategory from this exact list:
                ["DSA", "Low-Level Design", "Spring Boot", "Aptitude", "DBMS", "Computer Networks", "Operating Systems", "System Design", "Other"].

                Rules:
                - Rely ONLY on the provided title, description, and transcript excerpt.
                - If the topic does not clearly fit a technical category or is ambiguous, set primaryCategory to "Other", set uncertain to true, and give an honest confidenceScore below 0.6.
                - Return ONLY valid JSON matching this exact schema:
                {
                  "primaryCategory": "string",
                  "subcategory": "string",
                  "secondaryCategories": ["string"],
                  "explanation": "short 1-2 sentence explanation",
                  "confidenceScore": 0.0,
                  "uncertain": false
                }
                """;
    }

    public String buildCategoryDetectionUserPrompt(String title, String description, String transcriptExcerpt) {
        StringBuilder sb = new StringBuilder();
        sb.append("Video Title: ").append(title).append("\n");
        if (description != null && !description.isBlank()) {
            sb.append("Video Description: ").append(description.trim()).append("\n");
        }
        sb.append("\nTranscript Excerpt:\n").append(transcriptExcerpt);
        return sb.toString();
    }

    public String buildAnalysisSystemInstruction(LearningCategory category) {
        CategoryTemplate template = getTemplate(category);
        return """
                You are LearnMate, an accurate educational note-taking assistant.

                STRICT GROUNDING RULES:
                1. ONLY extract facts, concepts, examples, code snippets, references, and timestamps supported by the provided transcript.
                2. NEVER fabricate examples, timestamps, problem links, code, formulas, or technical claims.
                3. If a category section has no supporting content in the transcript, omit it or leave its items empty rather than inventing content.
                4. Keep transcript-grounded explanations separate from AI-generated supplementary clarifications:
                   - All main fields (summary, keyConcepts, importantPoints, topicSections, examples, importantTimestamps, relatedReferences) MUST be strictly grounded in the transcript.
                   - Place any optional helpful background clarifications NOT explicitly stated in the transcript ONLY inside "supplementaryExplanations" with disclaimer "AI-generated supplementary explanation — not directly stated in transcript".

                CATEGORY-SPECIFIC EXTRACTION INSTRUCTIONS (%s):
                %s

                OUTPUT FORMAT:
                Return ONLY valid JSON matching this exact structure:
                {
                  "summary": "concise 2-4 sentence summary grounded in transcript",
                  "keyConcepts": [
                    { "name": "string", "explanation": "string", "groundedInTranscript": true }
                  ],
                  "importantPoints": ["string"],
                  "topicSections": [
                    { "heading": "string", "items": ["string"] }
                  ],
                  "examples": [
                    { "title": "string", "description": "string", "codeSnippet": "string or null", "timestamp": "MM:SS or null" }
                  ],
                  "importantTimestamps": [
                    { "timestamp": "MM:SS", "startSeconds": 0, "topic": "string", "summary": "string" }
                  ],
                  "relatedReferences": ["string"],
                  "revisionQuestions": [
                    { "question": "string", "answerHint": "string" }
                  ],
                  "supplementaryExplanations": [
                    { "topic": "string", "explanation": "string", "disclaimer": "AI-generated supplementary explanation — not directly stated in transcript" }
                  ]
                }
                """.formatted(category.getDisplayName(), template.instructions());
    }

    public String buildAnalysisUserPrompt(
            String title,
            String description,
            LearningCategory category,
            String formattedTranscript
    ) {
        StringBuilder sb = new StringBuilder();
        sb.append("Video Title: ").append(title).append("\n");
        sb.append("Target Category: ").append(category.getDisplayName()).append("\n");
        if (description != null && !description.isBlank()) {
            sb.append("Description: ").append(description.trim()).append("\n");
        }
        sb.append("\nTimestamped Transcript:\n").append(formattedTranscript);
        return sb.toString();
    }

    public String buildChunkDigestSystemInstruction(LearningCategory category) {
        return """
                You are condensing one chunk of a long educational YouTube transcript (%s) for later synthesis.
                Preserve exact timestamps, key concepts, definitions, formulas, code/examples, and important points mentioned in this chunk.
                Do NOT invent information not present in the chunk.
                Return ONLY valid JSON:
                {
                  "chunkSummary": "string",
                  "keyPoints": ["string"],
                  "timestamps": [{ "timestamp": "MM:SS", "topic": "string" }]
                }
                """.formatted(category.getDisplayName());
    }

    public record CategoryTemplate(String templateId, String instructions) {
    }
}
