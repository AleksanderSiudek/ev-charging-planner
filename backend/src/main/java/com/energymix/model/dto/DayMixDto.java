package com.energymix.model.dto;

import java.time.LocalDate;
import java.util.Map;

import com.energymix.model.FuelType;

public record DayMixDto(LocalDate date, Map<FuelType, Double> fuelAverages, double cleanEnergyPercentage) {
}
