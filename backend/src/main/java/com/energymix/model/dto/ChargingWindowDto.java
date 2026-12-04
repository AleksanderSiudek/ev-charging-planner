package com.energymix.model.dto;

import java.time.Instant;

public record ChargingWindowDto(Instant startDateTime, Instant endDateTime, double averageCleanEnergyPercentage) {
}
