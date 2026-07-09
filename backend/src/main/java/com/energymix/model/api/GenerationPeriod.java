package com.energymix.model.api;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

// Jeden 30-minutowy interwał z API, np.:
// {"from":"2024-01-01T00:00Z","to":"2024-01-01T00:30Z","generationmix":[...]}
// @JsonProperty mapuje "generationmix" (JSON) -> generationMix (Java)
public record GenerationPeriod(
        String from,
        String to,
        @JsonProperty("generationmix") List<FuelMix> generationMix
) {}
