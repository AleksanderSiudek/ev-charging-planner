package com.energymix.model.api;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;

// A single 30-minute interval from the API, e.g.:
// {"from":"2024-01-01T00:00Z","to":"2024-01-01T00:30Z","generationmix":[...]}
public record GenerationPeriod(Instant from, Instant to, List<FuelMix> generationMix) {

    public GenerationPeriod {
        generationMix = generationMix == null ? List.of() : List.copyOf(generationMix);
    }

    // The API omits seconds ("...T00:00Z"), which Jackson cannot read as an Instant but can as an OffsetDateTime.
    @JsonCreator
    static GenerationPeriod fromJson(
            @JsonProperty("from") OffsetDateTime from,
            @JsonProperty("to") OffsetDateTime to,
            @JsonProperty("generationmix") List<FuelMix> generationMix) {
        return new GenerationPeriod(from.toInstant(), to.toInstant(), generationMix);
    }
}
