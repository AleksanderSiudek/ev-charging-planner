package com.energymix.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.energymix.model.dto.ChargerDto;
import com.energymix.repository.ChargerRepository;

@RestController
@RequestMapping("/api")
public class ChargerController {

    private final ChargerRepository chargerRepository;

    public ChargerController(ChargerRepository chargerRepository) {
        this.chargerRepository = chargerRepository;
    }

    @GetMapping("/chargers")
    List<ChargerDto> getChargers() {
        return chargerRepository.findAll().stream()
                .map(charger -> new ChargerDto(charger.getId(), charger.getName(), charger.getLocation()))
                .toList();
    }
}
