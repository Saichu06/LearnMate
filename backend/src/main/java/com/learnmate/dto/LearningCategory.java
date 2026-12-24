package com.learnmate.dto;

import com.fasterxml.jackson.annotation.JsonValue;

import java.util.Arrays;
import java.util.Optional;

/**
 * Supported educational learning categories in LearnMate.
 */
public enum LearningCategory {
    DSA("DSA", "Data Structures and Algorithms"),
    LOW_LEVEL_DESIGN("Low-Level Design", "LLD"),
    SPRING_BOOT("Spring Boot", "Spring"),
    APTITUDE("Aptitude", "Quantitative Aptitude"),
    DBMS("DBMS", "Database Management Systems"),
    COMPUTER_NETWORKS("Computer Networks", "Networking"),
    OPERATING_SYSTEMS("Operating Systems", "OS"),
    SYSTEM_DESIGN("System Design", "High-Level Design"),
    OTHER("Other", "General");

    private final String displayName;
    private final String alias;

    LearningCategory(String displayName, String alias) {
        this.displayName = displayName;
        this.alias = alias;
    }

    @JsonValue
    public String getDisplayName() {
        return displayName;
    }

    public String getAlias() {
        return alias;
    }

    /**
     * Resolves a category from its display name, enum constant name, or known alias (case-insensitive).
     */
    public static Optional<LearningCategory> fromLabel(String raw) {
        if (raw == null || raw.isBlank()) {
            return Optional.empty();
        }
        String normalized = raw.trim();
        return Arrays.stream(values())
                .filter(cat ->
                        cat.displayName.equalsIgnoreCase(normalized)
                                || cat.name().equalsIgnoreCase(normalized)
                                || cat.alias.equalsIgnoreCase(normalized))
                .findFirst();
    }
}
