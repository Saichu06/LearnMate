package com.learnmate.exception;

import org.springframework.http.HttpStatus;

/**
 * Base runtime exception for domain and application errors in LearnMate.
 */
public class LearnMateException extends RuntimeException {

    private final HttpStatus status;

    public LearnMateException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public LearnMateException(HttpStatus status, String message, Throwable cause) {
        super(message, cause);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
