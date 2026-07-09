package com.energymix.model.dto;

public record ChargingWindowDto(String startDateTime, String endDateTime, double averageCleanEnergyPercentage) {
}
