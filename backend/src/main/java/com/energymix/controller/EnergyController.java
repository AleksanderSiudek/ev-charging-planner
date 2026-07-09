package com.energymix.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.energymix.model.dto.ChargingWindowDto;
import com.energymix.model.dto.DayMixDto;
import com.energymix.service.EnergyService;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

@RestController
@RequestMapping("/api")
public class EnergyController {
    private final EnergyService energyService;

    public EnergyController(EnergyService energyService) {
        this.energyService = energyService;
    }

    @GetMapping("energy-mix")
    List<DayMixDto> getEnergyMix() {
        return energyService.getEnergyMix();
    }

    @GetMapping("charging-window")
    ChargingWindowDto getChargingWindow(@RequestParam int hours) {
        return energyService.findOptimalChargingWindow(hours);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<String> handleInvalidArgument(IllegalArgumentException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(ex.getMessage());
    }
}
