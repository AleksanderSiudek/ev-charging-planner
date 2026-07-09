package com.energymix.service;

import com.energymix.client.CarbonIntensityClient;
import com.energymix.model.api.FuelMix;
import com.energymix.model.api.GenerationPeriod;
import com.energymix.model.api.GenerationResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EnergyServiceTest {

    @Mock
    private CarbonIntensityClient client;

    @InjectMocks
    private EnergyService service;

    private GenerationPeriod period(String from, String to,
            double biomass, double nuclear, double hydro,
            double wind, double solar, double gas) {
        return new GenerationPeriod(from, to, List.of(
                new FuelMix("biomass", biomass),
                new FuelMix("nuclear", nuclear),
                new FuelMix("hydro", hydro),
                new FuelMix("wind", wind),
                new FuelMix("solar", solar),
                new FuelMix("gas", gas)));
    }

    // =========================================================================
    // Testy getEnergyMix()
    // =========================================================================

    @Test
    void getEnergyMix_groupsIntervalsByDate() {
        when(client.fetchGeneration(any(), any())).thenReturn(new GenerationResponse(List.of(
                period("2024-01-15T00:00Z", "2024-01-15T00:30Z", 0, 0, 0, 0, 0, 0),
                period("2024-01-15T00:30Z", "2024-01-15T01:00Z", 0, 0, 0, 0, 0, 0),
                period("2024-01-16T00:00Z", "2024-01-16T00:30Z", 0, 0, 0, 0, 0, 0),
                period("2024-01-16T00:30Z", "2024-01-16T01:00Z", 0, 0, 0, 0, 0, 0))));

        var result = service.getEnergyMix();

        assertThat(result).hasSize(2);

    }

    @Test
    void getEnergyMix_calculatesCorrectFuelAverages() {
        when(client.fetchGeneration(any(), any())).thenReturn(new GenerationResponse(List.of(
                period("2024-01-15T00:00Z", "2024-01-15T00:30Z", 0, 0, 0, 10, 0, 0),
                period("2024-01-15T00:30Z", "2024-01-15T01:00Z", 0, 0, 0, 30, 0, 0))));

        var result = service.getEnergyMix();

        assertThat(result.get(0).fuelAverages().get("wind")).isEqualTo(20.0);
    }

    @Test
    void getEnergyMix_countsOnlyCleanFuelsInCleanPercentage() {
        when(client.fetchGeneration(any(), any())).thenReturn(new GenerationResponse(List.of(
                period("2024-01-15T00:00Z", "2024-01-15T00:30Z", 5, 20, 5, 30, 10, 30))));

        var result = service.getEnergyMix();

        assertThat(result.get(0).cleanEnergyPercentage()).isEqualTo(70.0);
    }

    @Test
    void getEnergyMix_returnsDaysInAscendingOrder() {
        when(client.fetchGeneration(any(), any())).thenReturn(new GenerationResponse(List.of(

                period("2024-01-16T00:00Z", "2024-01-16T00:30Z", 0, 0, 0, 0, 0, 0),
                period("2024-01-16T00:30Z", "2024-01-16T01:00Z", 0, 0, 0, 0, 0, 0),
                period("2024-01-15T00:00Z", "2024-01-15T00:30Z", 0, 0, 0, 0, 0, 0),
                period("2024-01-15T00:30Z", "2024-01-15T01:00Z", 0, 0, 0, 0, 0, 0))));

        var result = service.getEnergyMix();
        assertThat(result.get(0).date()).isEqualTo("2024-01-15");
        assertThat(result.get(1).date()).isEqualTo("2024-01-16");

    }

    // =========================================================================
    // Testy findOptimalChargingWindow()
    // =========================================================================

    @Test
    void findOptimalChargingWindow_findsWindowWithHighestCleanEnergy() {
        when(client.fetchGeneration(any(), any())).thenReturn(new GenerationResponse(List.of(
                period("2024-01-16T00:00Z", "2024-01-16T00:30Z", 0, 0, 0, 30, 0, 0),
                period("2024-01-16T00:30Z", "2024-01-16T01:00Z", 0, 0, 0, 30, 0, 0),
                period("2024-01-15T00:00Z", "2024-01-15T00:30Z", 0, 0, 0, 80, 0, 0),
                period("2024-01-15T00:30Z", "2024-01-15T01:00Z", 0, 0, 0, 80, 0, 0),
                period("2024-01-14T00:00Z", "2024-01-14T00:30Z", 0, 0, 0, 30, 0, 0),
                period("2024-01-14T00:30Z", "2024-01-14T01:00Z", 0, 0, 0, 30, 0, 0))));

        var result = service.findOptimalChargingWindow(1);

        assertThat(result.startDateTime()).isEqualTo("2024-01-15T00:00Z");
        assertThat(result.endDateTime()).isEqualTo("2024-01-15T01:00Z");
        assertThat(result.averageCleanEnergyPercentage()).isEqualTo(80.0);
    }

    @Test
    void findOptimalChargingWindow_windowCanCrossMidnight() {
        when(client.fetchGeneration(any(), any())).thenReturn(new GenerationResponse(List.of(
                period("2024-01-15T23:00Z", "2024-01-15T23:30Z", 0, 0, 0, 30, 0, 0),
                period("2024-01-15T23:30Z", "2024-01-16T00:00Z", 0, 0, 0, 80, 0, 0),
                period("2024-01-16T00:00Z", "2024-01-16T00:30Z", 0, 0, 0, 80, 0, 0),
                period("2024-01-16T00:30Z", "2024-01-16T01:00Z", 0, 0, 0, 30, 0, 0))));

        var result = service.findOptimalChargingWindow(1);

        assertThat(result.startDateTime()).contains("T23:30Z");
        assertThat(result.endDateTime()).contains("T00:30Z");

    }

    @Test
    void findOptimalChargingWindow_throwsForInvalidDuration() {
        assertThatThrownBy(() -> service.findOptimalChargingWindow(0))
                .isInstanceOf(IllegalArgumentException.class);

        assertThatThrownBy(() -> service.findOptimalChargingWindow(7))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void findOptimalChargingWindow_returnsCorrectStartAndEndTimes() {
        var expected = List.of(
                period("2024-01-16T00:30Z", "2024-01-16T01:00Z", 0, 0, 0, 10, 0, 0),
                period("2024-01-15T00:00Z", "2024-01-15T00:30Z", 0, 0, 0, 90, 0, 0),
                period("2024-01-15T00:30Z", "2024-01-15T01:00Z", 0, 0, 0, 70, 0, 0),
                period("2024-01-14T00:00Z", "2024-01-14T00:30Z", 0, 0, 0, 10, 0, 0));

        when(client.fetchGeneration(any(), any())).thenReturn(new GenerationResponse(expected));
        var result = service.findOptimalChargingWindow(1);
        assertThat(result.startDateTime()).isEqualTo(expected.get(1).from());
        assertThat(result.endDateTime()).isEqualTo(expected.get(2).to());
    }
}
