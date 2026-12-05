package com.energymix.exception;

import java.time.Clock;
import java.util.ArrayList;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.TypeMismatchException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Turns every failure, framework-raised or ours, into the single {@link ApiError} shape. */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    private final Clock clock;

    public GlobalExceptionHandler(Clock clock) {
        this.clock = clock;
    }

    @ExceptionHandler(UpstreamUnavailableException.class)
    ResponseEntity<Object> handleUpstreamUnavailable(UpstreamUnavailableException ex) {
        return respond(HttpStatus.BAD_GATEWAY, ErrorCode.UPSTREAM_UNAVAILABLE, ex.getMessage());
    }

    @ExceptionHandler(SlotTakenException.class)
    ResponseEntity<Object> handleSlotTaken(SlotTakenException ex) {
        return respond(HttpStatus.CONFLICT, ErrorCode.SLOT_TAKEN, ex.getMessage());
    }

    @ExceptionHandler(ReservationInPastException.class)
    ResponseEntity<Object> handleReservationInPast(ReservationInPastException ex) {
        return respond(HttpStatus.BAD_REQUEST, ErrorCode.RESERVATION_IN_PAST, ex.getMessage());
    }

    @ExceptionHandler(ResourceNotFoundException.class)
    ResponseEntity<Object> handleResourceNotFound(ResourceNotFoundException ex) {
        return respond(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<Object> handleUnexpected(Exception ex) {
        log.error("Unhandled exception", ex);
        return respond(HttpStatus.INTERNAL_SERVER_ERROR, ErrorCode.INTERNAL_ERROR, "Something went wrong on our side");
    }

    @Override
    protected ResponseEntity<Object> handleHandlerMethodValidationException(
            HandlerMethodValidationException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        List<String> problems = new ArrayList<>();
        for (var result : ex.getAllValidationResults()) {
            for (var error : result.getResolvableErrors()) {
                problems.add(result.getMethodParameter().getParameterName() + " " + error.getDefaultMessage());
            }
        }
        return respond(HttpStatus.BAD_REQUEST, ErrorCode.INVALID_PARAMETER, String.join("; ", problems));
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        List<String> problems = new ArrayList<>();
        for (var error : ex.getBindingResult().getFieldErrors()) {
            problems.add(error.getField() + " " + error.getDefaultMessage());
        }
        return respond(HttpStatus.BAD_REQUEST, ErrorCode.INVALID_PARAMETER, String.join("; ", problems));
    }

    @Override
    protected ResponseEntity<Object> handleTypeMismatch(
            TypeMismatchException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        var message = "Parameter '%s' has an invalid value".formatted(ex.getPropertyName());
        return respond(HttpStatus.BAD_REQUEST, ErrorCode.INVALID_PARAMETER, message);
    }

    @Override
    protected ResponseEntity<Object> handleMissingServletRequestParameter(
            MissingServletRequestParameterException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        var message = "Parameter '%s' is required".formatted(ex.getParameterName());
        return respond(HttpStatus.BAD_REQUEST, ErrorCode.MISSING_PARAMETER, message);
    }

    @Override
    protected ResponseEntity<Object> handleExceptionInternal(
            Exception ex, Object body, HttpHeaders headers, HttpStatusCode statusCode, WebRequest request) {
        var status = HttpStatus.valueOf(statusCode.value());
        var message = body instanceof ProblemDetail problem && problem.getDetail() != null
                ? problem.getDetail()
                : status.getReasonPhrase();
        return respond(status, codeFor(status), message);
    }

    private ErrorCode codeFor(HttpStatus status) {
        return switch (status) {
            case NOT_FOUND -> ErrorCode.NOT_FOUND;
            case METHOD_NOT_ALLOWED -> ErrorCode.METHOD_NOT_ALLOWED;
            default -> status.is4xxClientError() ? ErrorCode.INVALID_PARAMETER : ErrorCode.INTERNAL_ERROR;
        };
    }

    private ResponseEntity<Object> respond(HttpStatus status, ErrorCode code, String message) {
        return ResponseEntity.status(status)
                .body(new ApiError(clock.instant(), status.value(), code, message));
    }
}
