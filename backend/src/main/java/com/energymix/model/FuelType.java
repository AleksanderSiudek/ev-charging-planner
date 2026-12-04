package com.energymix.model;

import java.util.Arrays;
import java.util.Locale;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum FuelType {
    BIOMASS(true),
    COAL(false),
    GAS(false),
    HYDRO(true),
    IMPORTS(false),
    NUCLEAR(true),
    OTHER(false),
    SOLAR(true),
    WIND(true);

    private final boolean clean;

    FuelType(boolean clean) {
        this.clean = clean;
    }

    public boolean isClean() {
        return clean;
    }

    /** Lowercase name used by the Carbon Intensity API and by our own JSON. */
    @JsonValue
    public String apiName() {
        return name().toLowerCase(Locale.ROOT);
    }

    /** A fuel we don't know yet must not break parsing, so it is reported as OTHER. */
    @JsonCreator
    static FuelType fromApiName(String value) {
        return Arrays.stream(values())
                .filter(fuel -> fuel.apiName().equalsIgnoreCase(value))
                .findFirst()
                .orElse(OTHER);
    }
}
