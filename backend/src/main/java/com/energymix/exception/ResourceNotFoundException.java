package com.energymix.exception;

/** A charger or reservation with the given id does not exist. */
public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String message) {
        super(message);
    }
}
