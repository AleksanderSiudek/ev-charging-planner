package com.energymix.model.api;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

// A single 30-minute interval from the API, e.g.:
// {"from":"2024-01-01T00:00Z","to":"2024-01-01T00:30Z","generationmix":[...]}
// @JsonProperty maps "generationmix" (JSON) -> generationMix (Java)
public record GenerationPeriod(
        String from,
        String to,
        @JsonProperty("generationmix") List<FuelMix> generationMix
) {}
