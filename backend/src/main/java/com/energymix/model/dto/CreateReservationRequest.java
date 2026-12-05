package com.energymix.model.dto;

import java.time.Instant;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateReservationRequest(
        @NotNull Long chargerId,
        @NotNull Instant startTime,
        @NotNull @Min(1) @Max(6) Integer durationHours,
        @NotBlank @Size(max = 50) String driverName) {
}
