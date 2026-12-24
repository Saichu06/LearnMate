package com.learnmate.integration;

import com.learnmate.dto.LearningCategory;
import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class PromptTemplateRegistryTest {

    private final PromptTemplateRegistry registry = new PromptTemplateRegistry();

    @Test
    void providesDistinctTemplateForEveryCategoryWithGroundingRules() {
        Set<String> templateIds = new HashSet<>();

        for (LearningCategory category : LearningCategory.values()) {
            PromptTemplateRegistry.CategoryTemplate template = registry.getTemplate(category);
            assertThat(template.templateId()).isNotBlank();
            assertThat(templateIds.add(template.templateId())).isTrue();

            String systemInstruction = registry.buildAnalysisSystemInstruction(category);
            assertThat(systemInstruction).contains("STRICT GROUNDING RULES");
            assertThat(systemInstruction).contains("supplementaryExplanations");
            assertThat(systemInstruction).contains(category.getDisplayName());
        }

        assertThat(templateIds).hasSize(9);
    }

    @Test
    void buildsCategorySpecificExtractionGuidance() {
        assertThat(registry.buildAnalysisSystemInstruction(LearningCategory.DSA))
                .contains("Time & Space Complexity", "Problem-Solving Patterns");
        assertThat(registry.buildAnalysisSystemInstruction(LearningCategory.LOW_LEVEL_DESIGN))
                .contains("Design Principles & SOLID", "Relationships & UML Concepts");
        assertThat(registry.buildAnalysisSystemInstruction(LearningCategory.SPRING_BOOT))
                .contains("Annotations", "Dependency Injection & Configuration");
        assertThat(registry.buildAnalysisSystemInstruction(LearningCategory.DBMS))
                .contains("Normalization", "Transactions & ACID Properties");
        assertThat(registry.buildAnalysisSystemInstruction(LearningCategory.SYSTEM_DESIGN))
                .contains("Scalability & Load Balancing", "Caching Strategy");
    }
}
