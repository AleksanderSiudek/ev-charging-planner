package com.energymix.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.energymix.model.dto.ChargingWindowDto;
import com.energymix.model.dto.DayMixDto;
import com.energymix.service.EnergyService;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

@RestController
@RequestMapping("/api")
public class EnergyController {

    static final int MIN_CHARGING_HOURS = 1;
    static final int MAX_CHARGING_HOURS = 6;

    private final EnergyService energyService;

    public EnergyController(EnergyService energyService) {
        this.energyService = energyService;
    }

    @GetMapping("/energy-mix")
    List<DayMixDto> getEnergyMix() {
        return energyService.getEnergyMix();
    }

    @GetMapping("/charging-window")
    ChargingWindowDto getChargingWindow(
            @RequestParam @Min(MIN_CHARGING_HOURS) @Max(MAX_CHARGING_HOURS) int hours) {
        return energyService.findOptimalChargingWindow(hours);
    }
}
