package com.energymix.exception;

import java.time.Instant;

/** The single error shape returned by every endpoint. */
public record ApiError(Instant timestamp, int status, ErrorCode code, String message) {
}
