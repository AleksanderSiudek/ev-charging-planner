package com.energymix.model;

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

    @JsonValue
    public String apiName() {
        return name().toLowerCase(Locale.ROOT);
    }

    // unknown fuels become OTHER instead of failing the whole response
    @JsonCreator
    static FuelType fromApiName(String value) {
        for (FuelType fuel : values()) {
            if (fuel.apiName().equalsIgnoreCase(value)) {
                return fuel;
            }
        }
        return OTHER;
    }
}
