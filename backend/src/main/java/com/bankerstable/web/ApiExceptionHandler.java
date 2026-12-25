package com.bankerstable.web;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.Map;

/** Every failure leaves as {error, status}, with a message fit to show a player. */
@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    private static ResponseEntity<Map<String, Object>> reply(HttpStatusCode status, String message) {
        return ResponseEntity.status(status).body(Map.of("error", message, "status", status.value()));
    }

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String, Object>> handleApi(ApiException ex) {
        return reply(ex.getStatus(), ex.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        return reply(HttpStatus.BAD_REQUEST, ex.getBindingResult().getFieldErrors().stream()
                .findFirst()
                .map(e -> String.valueOf(e.getDefaultMessage()))
                .orElse("That request wasn't valid."));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    public ResponseEntity<Map<String, Object>> handleUnreadable() {
        return reply(HttpStatus.BAD_REQUEST, "That request could not be read.");
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<Map<String, Object>> handleMissing() {
        return reply(HttpStatus.NOT_FOUND, "No such endpoint.");
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<Map<String, Object>> handleMethod(HttpRequestMethodNotSupportedException ex) {
        return reply(HttpStatus.METHOD_NOT_ALLOWED, ex.getMethod() + " isn't allowed here.");
    }

    /** Two requests raced to save the same thing, such as a double-tapped sign-in. */
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, Object>> handleClash(DataIntegrityViolationException ex) {
        log.warn("Conflicting write: {}", ex.getMostSpecificCause().getMessage());
        return reply(HttpStatus.CONFLICT, "That was already being saved. Try again.");
    }

    /** The details go to the log, never to the caller. */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleUnexpected(Exception ex) {
        if (ex instanceof ErrorResponse known && known.getStatusCode().is4xxClientError()) {
            return reply(known.getStatusCode(), "That request wasn't valid.");
        }
        log.error("Unhandled error", ex);
        return reply(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong on the server. Try again in a moment.");
    }
}
