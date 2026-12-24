package com.learnmate.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown when a submitted YouTube transcript is empty, malformed, or fails domain validation.
 */
public class InvalidTranscriptException extends LearnMateException {

    public InvalidTranscriptException(String message) {
        super(HttpStatus.BAD_REQUEST, message);
    }
}
