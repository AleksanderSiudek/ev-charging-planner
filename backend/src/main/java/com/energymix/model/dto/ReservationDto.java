package com.energymix.model.dto;

import java.time.Instant;

public record ReservationDto(
        Long id,
        Long chargerId,
        String chargerName,
        String driverName,
        Instant startTime,
        Instant endTime) {
}
