package com.energymix.model.dto;

public record DayMixDto(String date, java.util.Map<String, Double> fuelAverages, double cleanEnergyPercentage) {
}
