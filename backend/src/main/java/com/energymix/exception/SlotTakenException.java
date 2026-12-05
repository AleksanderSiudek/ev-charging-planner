package com.energymix.exception;

/** The charger already has a reservation overlapping the requested time range. */
public class SlotTakenException extends RuntimeException {

    public SlotTakenException(String message) {
        super(message);
    }
}
