package com.energymix.exception;

/** The requested start time is before now. */
public class ReservationInPastException extends RuntimeException {

    public ReservationInPastException(String message) {
        super(message);
    }
}
