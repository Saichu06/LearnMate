package com.learnmate.dto;

import java.util.List;

/**
 * Classification result describing the primary learning category, subcategory,
 * secondary categories, rationale, confidence score, and whether the user explicitly overrode it.
 */
public record CategoryDetectionResult(
        LearningCategory primaryCategory,
        String subcategory,
        List<LearningCategory> secondaryCategories,
        String explanation,
        double confidenceScore,
        boolean uncertain,
        boolean userSelected
) {
}
