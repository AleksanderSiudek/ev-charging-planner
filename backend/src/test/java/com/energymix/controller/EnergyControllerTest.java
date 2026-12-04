package com.energymix.controller;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

import com.energymix.config.EnergyMixProperties;
import com.energymix.exception.UpstreamUnavailableException;
import com.energymix.model.FuelType;
import com.energymix.model.dto.ChargingWindowDto;
import com.energymix.model.dto.DayMixDto;
import com.energymix.service.EnergyService;

@WebMvcTest(EnergyController.class)
@Import(EnergyControllerTest.FixedClockConfig.class)
class EnergyControllerTest {

    @TestConfiguration
    @EnableConfigurationProperties(EnergyMixProperties.class)
    static class FixedClockConfig {
        @Bean
        Clock clock() {
            return Clock.fixed(Instant.parse("2024-01-15T12:00:00Z"), ZoneOffset.UTC);
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private EnergyService energyService;

    @Test
    void getEnergyMix_returnsDaysWithLowercaseFuelNames() throws Exception {
        when(energyService.getEnergyMix()).thenReturn(List.of(
                new DayMixDto(LocalDate.of(2024, 1, 15), Map.of(FuelType.WIND, 30.0, FuelType.GAS, 70.0), 30.0)));

        mockMvc.perform(get("/api/energy-mix"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].date").value("2024-01-15"))
                .andExpect(jsonPath("$[0].fuelAverages.wind").value(30.0))
                .andExpect(jsonPath("$[0].fuelAverages.gas").value(70.0))
                .andExpect(jsonPath("$[0].cleanEnergyPercentage").value(30.0));
    }

    @Test
    void getChargingWindow_returnsIsoTimestamps() throws Exception {
        when(energyService.findOptimalChargingWindow(3)).thenReturn(new ChargingWindowDto(
                Instant.parse("2024-01-15T14:00:00Z"), Instant.parse("2024-01-15T17:00:00Z"), 78.3));

        mockMvc.perform(get("/api/charging-window").param("hours", "3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.startDateTime").value("2024-01-15T14:00:00Z"))
                .andExpect(jsonPath("$.endDateTime").value("2024-01-15T17:00:00Z"))
                .andExpect(jsonPath("$.averageCleanEnergyPercentage").value(78.3));
    }

    @ParameterizedTest
    @CsvSource({"1", "6"})
    void getChargingWindow_acceptsTheBoundaryValues(String hours) throws Exception {
        when(energyService.findOptimalChargingWindow(anyInt())).thenReturn(new ChargingWindowDto(
                Instant.parse("2024-01-15T14:00:00Z"), Instant.parse("2024-01-15T15:00:00Z"), 50));

        mockMvc.perform(get("/api/charging-window").param("hours", hours))
                .andExpect(status().isOk());

        verify(energyService).findOptimalChargingWindow(Integer.parseInt(hours));
    }

    @ParameterizedTest
    @CsvSource({
            "0,   INVALID_PARAMETER",
            "7,   INVALID_PARAMETER",
            "-1,  INVALID_PARAMETER",
            "3.5, INVALID_PARAMETER",
            "abc, INVALID_PARAMETER"
    })
    void getChargingWindow_rejectsInvalidHours_withOneErrorShape(String hours, String code) throws Exception {
        mockMvc.perform(get("/api/charging-window").param("hours", hours))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.code").value(code))
                .andExpect(jsonPath("$.message").value(containsString("hours")))
                .andExpect(jsonPath("$.message").value(not(containsString("For input string"))))
                .andExpect(jsonPath("$.timestamp").value(notNullValue()));

        verifyNoInteractions(energyService);
    }

    @Test
    void getChargingWindow_rejectsAnEmptyValue() throws Exception {
        mockMvc.perform(get("/api/charging-window").param("hours", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.code").value("INVALID_PARAMETER"))
                .andExpect(jsonPath("$.message").value(containsString("hours")));

        verifyNoInteractions(energyService);
    }

    @Test
    void getChargingWindow_rejectsAMissingParameter() throws Exception {
        mockMvc.perform(get("/api/charging-window"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.code").value("MISSING_PARAMETER"))
                .andExpect(jsonPath("$.message").value(containsString("hours")))
                .andExpect(jsonPath("$.timestamp").value(notNullValue()));

        verifyNoInteractions(energyService);
    }

    @Test
    void upstreamFailure_isReportedAsBadGateway_notAsServerError() throws Exception {
        when(energyService.getEnergyMix()).thenThrow(new UpstreamUnavailableException("Energy data provider is down"));

        mockMvc.perform(get("/api/energy-mix"))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.status").value(502))
                .andExpect(jsonPath("$.code").value("UPSTREAM_UNAVAILABLE"))
                .andExpect(jsonPath("$.message").value("Energy data provider is down"));
    }

    @Test
    void unexpectedFailure_returnsGenericMessage_withoutLeakingDetails() throws Exception {
        when(energyService.getEnergyMix()).thenThrow(new IllegalStateException("secret internal detail"));

        mockMvc.perform(get("/api/energy-mix"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.code").value("INTERNAL_ERROR"))
                .andExpect(jsonPath("$.message").value(not(containsString("secret"))));
    }

    @Test
    void unknownPath_usesTheSameErrorShape() throws Exception {
        mockMvc.perform(get("/api/nope"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.code").value("NOT_FOUND"))
                .andExpect(jsonPath("$.message").value(notNullValue()));
    }

    @Test
    void wrongHttpMethod_usesTheSameErrorShape() throws Exception {
        mockMvc.perform(post("/api/energy-mix"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405))
                .andExpect(jsonPath("$.code").value("METHOD_NOT_ALLOWED"));
    }
}
