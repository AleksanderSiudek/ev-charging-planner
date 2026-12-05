package com.energymix.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.energymix.client.CarbonIntensityClient;
import com.energymix.config.EnergyMixProperties;
import com.energymix.exception.UpstreamUnavailableException;
import com.energymix.model.FuelType;
import com.energymix.model.api.FuelMix;
import com.energymix.model.api.GenerationPeriod;

@ExtendWith(MockitoExtension.class)
class EnergyServiceTest {

    private static final ZoneId LONDON = ZoneId.of("Europe/London");

    @Mock
    private CarbonIntensityClient client;

    private EnergyService serviceAt(String now) {
        var clock = Clock.fixed(Instant.parse(now), ZoneOffset.UTC);
        return new EnergyService(client, clock, new EnergyMixProperties(LONDON, null, null));
    }

    private EnergyService service() {
        return serviceAt("2024-01-15T00:10:00Z");
    }

    /** A 30-minute interval starting at {@code from}, with the given share of wind (clean) and gas (not clean). */
    private static GenerationPeriod period(String from, double wind, double gas) {
        var start = Instant.parse(from);
        return new GenerationPeriod(start, start.plus(Duration.ofMinutes(30)), List.of(
                new FuelMix(FuelType.WIND, wind),
                new FuelMix(FuelType.GAS, gas)));
    }

    private void apiReturns(GenerationPeriod... periods) {
        when(client.fetchGeneration(any(), any())).thenReturn(List.of(periods));
    }

    // ---------------------------------------------------------------- getEnergyMix()

    @Test
    void getEnergyMix_groupsIntervalsByDate() {
        apiReturns(
                period("2024-01-15T00:00:00Z", 0, 0),
                period("2024-01-15T00:30:00Z", 0, 0),
                period("2024-01-16T00:00:00Z", 0, 0),
                period("2024-01-16T00:30:00Z", 0, 0));

        var result = service().getEnergyMix();

        assertThat(result).hasSize(2);
    }

    @Test
    void getEnergyMix_usesLondonDateNotUtcDate_duringSummerTime() {
        // 22:30Z is 23:30 BST on the 15th; 23:00Z and 23:30Z are already the 16th in London.
        apiReturns(
                period("2024-07-15T22:30:00Z", 10, 0),
                period("2024-07-15T23:00:00Z", 20, 0),
                period("2024-07-15T23:30:00Z", 40, 0));

        var result = service().getEnergyMix();

        assertThat(result).extracting(day -> day.date())
                .containsExactly(LocalDate.of(2024, 7, 15), LocalDate.of(2024, 7, 16));
        assertThat(result.get(0).fuelAverages().get(FuelType.WIND)).isEqualTo(10.0);
        assertThat(result.get(1).fuelAverages().get(FuelType.WIND)).isEqualTo(30.0);
    }

    @Test
    void getEnergyMix_usesUtcDate_duringWinterTime() {
        apiReturns(
                period("2024-01-15T23:30:00Z", 0, 0),
                period("2024-01-16T00:00:00Z", 0, 0));

        var result = service().getEnergyMix();

        assertThat(result).extracting(day -> day.date())
                .containsExactly(LocalDate.of(2024, 1, 15), LocalDate.of(2024, 1, 16));
    }

    @Test
    void getEnergyMix_calculatesCorrectFuelAverages() {
        apiReturns(
                period("2024-01-15T00:00:00Z", 10, 0),
                period("2024-01-15T00:30:00Z", 30, 0));

        var result = service().getEnergyMix();

        assertThat(result.get(0).fuelAverages().get(FuelType.WIND)).isEqualTo(20.0);
    }

    @Test
    void getEnergyMix_averagesOverAllIntervals_whenAFuelIsMissingFromSome() {
        var windy = period("2024-01-15T00:00:00Z", 40, 0);
        var noWind = new GenerationPeriod(Instant.parse("2024-01-15T00:30:00Z"), Instant.parse("2024-01-15T01:00:00Z"),
                List.of(new FuelMix(FuelType.GAS, 10)));
        when(client.fetchGeneration(any(), any())).thenReturn(List.of(windy, noWind));

        var result = service().getEnergyMix();

        assertThat(result.get(0).fuelAverages().get(FuelType.WIND)).isEqualTo(20.0);
    }

    @Test
    void getEnergyMix_countsOnlyCleanFuelsInCleanPercentage() {
        var period = new GenerationPeriod(Instant.parse("2024-01-15T00:00:00Z"), Instant.parse("2024-01-15T00:30:00Z"),
                List.of(
                        new FuelMix(FuelType.BIOMASS, 5),
                        new FuelMix(FuelType.NUCLEAR, 20),
                        new FuelMix(FuelType.HYDRO, 5),
                        new FuelMix(FuelType.WIND, 30),
                        new FuelMix(FuelType.SOLAR, 10),
                        new FuelMix(FuelType.GAS, 20),
                        new FuelMix(FuelType.COAL, 5),
                        new FuelMix(FuelType.IMPORTS, 3),
                        new FuelMix(FuelType.OTHER, 2)));
        when(client.fetchGeneration(any(), any())).thenReturn(List.of(period));

        var result = service().getEnergyMix();

        assertThat(result.get(0).cleanEnergyPercentage()).isEqualTo(70.0);
    }

    @Test
    void getEnergyMix_returnsDaysInAscendingOrder() {
        apiReturns(
                period("2024-01-16T00:00:00Z", 0, 0),
                period("2024-01-15T00:00:00Z", 0, 0));

        var result = service().getEnergyMix();

        assertThat(result).extracting(day -> day.date())
                .containsExactly(LocalDate.of(2024, 1, 15), LocalDate.of(2024, 1, 16));
    }

    @Test
    void getEnergyMix_requestsThreeLondonDays_startingAtLondonMidnight() {
        apiReturns(period("2024-07-14T23:00:00Z", 0, 0));
        var from = ArgumentCaptor.forClass(Instant.class);
        var to = ArgumentCaptor.forClass(Instant.class);

        serviceAt("2024-07-15T10:00:00Z").getEnergyMix();

        verify(client).fetchGeneration(from.capture(), to.capture());
        assertThat(from.getValue()).isEqualTo(Instant.parse("2024-07-14T23:00:00Z")); // 00:00 BST on the 15th
        assertThat(to.getValue()).isEqualTo(Instant.parse("2024-07-17T23:00:00Z")); // 00:00 BST on the 18th
    }

    @Test
    void getEnergyMix_propagatesUpstreamFailure() {
        when(client.fetchGeneration(any(), any())).thenThrow(new UpstreamUnavailableException("down"));

        assertThatThrownBy(() -> service().getEnergyMix()).isInstanceOf(UpstreamUnavailableException.class);
    }

    // ------------------------------------------------------ findOptimalChargingWindow()

    @Test
    void findOptimalChargingWindow_findsWindowWithHighestCleanEnergy() {
        apiReturns(
                period("2024-01-15T00:00:00Z", 30, 0),
                period("2024-01-15T00:30:00Z", 30, 0),
                period("2024-01-15T01:00:00Z", 80, 0),
                period("2024-01-15T01:30:00Z", 80, 0),
                period("2024-01-15T02:00:00Z", 30, 0),
                period("2024-01-15T02:30:00Z", 30, 0));

        var result = service().findOptimalChargingWindow(1);

        assertThat(result.startDateTime()).isEqualTo(Instant.parse("2024-01-15T01:00:00Z"));
        assertThat(result.endDateTime()).isEqualTo(Instant.parse("2024-01-15T02:00:00Z"));
        assertThat(result.averageCleanEnergyPercentage()).isCloseTo(80.0, within(1e-9));
    }

    @Test
    void findOptimalChargingWindow_countsTwoIntervalsPerHour() {
        apiReturns(
                period("2024-01-15T00:00:00Z", 10, 0),
                period("2024-01-15T00:30:00Z", 90, 0),
                period("2024-01-15T01:00:00Z", 90, 0),
                period("2024-01-15T01:30:00Z", 90, 0),
                period("2024-01-15T02:00:00Z", 60, 0),
                period("2024-01-15T02:30:00Z", 10, 0));

        var result = service().findOptimalChargingWindow(2);

        // 2 hours = 4 intervals: 00:30-02:30 averages 82.5, beating 00:00-02:00 (72.5) and 01:00-03:00 (62.5).
        assertThat(result.startDateTime()).isEqualTo(Instant.parse("2024-01-15T00:30:00Z"));
        assertThat(result.endDateTime()).isEqualTo(Instant.parse("2024-01-15T02:30:00Z"));
        assertThat(result.averageCleanEnergyPercentage()).isCloseTo(82.5, within(1e-9));
    }

    @Test
    void findOptimalChargingWindow_windowCanCrossMidnight() {
        apiReturns(
                period("2024-01-15T23:00:00Z", 30, 0),
                period("2024-01-15T23:30:00Z", 80, 0),
                period("2024-01-16T00:00:00Z", 80, 0),
                period("2024-01-16T00:30:00Z", 30, 0));

        var result = service().findOptimalChargingWindow(1);

        assertThat(result.startDateTime()).isEqualTo(Instant.parse("2024-01-15T23:30:00Z"));
        assertThat(result.endDateTime()).isEqualTo(Instant.parse("2024-01-16T00:30:00Z"));
    }

    @Test
    void findOptimalChargingWindow_picksEarliestWindow_onTie() {
        apiReturns(
                period("2024-01-15T00:00:00Z", 50, 0),
                period("2024-01-15T00:30:00Z", 50, 0),
                period("2024-01-15T01:00:00Z", 50, 0),
                period("2024-01-15T01:30:00Z", 50, 0));

        var result = service().findOptimalChargingWindow(1);

        assertThat(result.startDateTime()).isEqualTo(Instant.parse("2024-01-15T00:00:00Z"));
    }

    @Test
    void findOptimalChargingWindow_neverSpansAGapInTheData() {
        // The tempting window 00:30-02:30 would glue 90 + 90 across the missing 01:00-02:00 hour.
        apiReturns(
                period("2024-01-15T00:00:00Z", 10, 0),
                period("2024-01-15T00:30:00Z", 90, 0),
                period("2024-01-15T02:00:00Z", 90, 0),
                period("2024-01-15T02:30:00Z", 10, 0));

        var result = service().findOptimalChargingWindow(1);

        assertThat(result.startDateTime()).isEqualTo(Instant.parse("2024-01-15T00:00:00Z"));
        assertThat(result.endDateTime()).isEqualTo(Instant.parse("2024-01-15T01:00:00Z"));
        assertThat(result.averageCleanEnergyPercentage()).isCloseTo(50.0, within(1e-9));
    }

    @Test
    void findOptimalChargingWindow_sortsIntervalsBeforeSearching() {
        apiReturns(
                period("2024-01-15T00:30:00Z", 90, 0),
                period("2024-01-15T01:00:00Z", 10, 0),
                period("2024-01-15T00:00:00Z", 90, 0));

        var result = service().findOptimalChargingWindow(1);

        assertThat(result.startDateTime()).isEqualTo(Instant.parse("2024-01-15T00:00:00Z"));
        assertThat(result.endDateTime()).isEqualTo(Instant.parse("2024-01-15T01:00:00Z"));
    }

    @Test
    void findOptimalChargingWindow_failsGracefully_whenFewerIntervalsThanTheWindowNeeds() {
        apiReturns(
                period("2024-01-15T00:00:00Z", 50, 0),
                period("2024-01-15T00:30:00Z", 50, 0),
                period("2024-01-15T01:00:00Z", 50, 0));

        assertThatThrownBy(() -> service().findOptimalChargingWindow(2))
                .isInstanceOf(UpstreamUnavailableException.class);
    }

    @Test
    void findOptimalChargingWindow_failsGracefully_whenNoGapFreeWindowExists() {
        apiReturns(
                period("2024-01-15T00:00:00Z", 50, 0),
                period("2024-01-15T02:00:00Z", 50, 0));

        assertThatThrownBy(() -> service().findOptimalChargingWindow(1))
                .isInstanceOf(UpstreamUnavailableException.class);
    }

    @Test
    void findOptimalChargingWindow_requestsFortyEightHours_startingAtTheNextHalfHour() {
        apiReturns(
                period("2024-01-15T13:00:00Z", 50, 0),
                period("2024-01-15T13:30:00Z", 50, 0));
        var from = ArgumentCaptor.forClass(Instant.class);
        var to = ArgumentCaptor.forClass(Instant.class);

        serviceAt("2024-01-15T12:47:31Z").findOptimalChargingWindow(1);

        verify(client).fetchGeneration(from.capture(), to.capture());
        // Never 12:30: that window has already started, so it could not be reserved any more.
        assertThat(from.getValue()).isEqualTo(Instant.parse("2024-01-15T13:00:00Z"));
        assertThat(to.getValue()).isEqualTo(Instant.parse("2024-01-17T13:00:00Z"));
    }

    @Test
    void findOptimalChargingWindow_startingExactlyOnAHalfHour_searchesFromNow() {
        apiReturns(
                period("2024-01-15T12:30:00Z", 50, 0),
                period("2024-01-15T13:00:00Z", 50, 0));
        var from = ArgumentCaptor.forClass(Instant.class);

        serviceAt("2024-01-15T12:30:00Z").findOptimalChargingWindow(1);

        verify(client).fetchGeneration(from.capture(), org.mockito.ArgumentMatchers.any());
        assertThat(from.getValue()).isEqualTo(Instant.parse("2024-01-15T12:30:00Z"));
    }

    @Test
    void findOptimalChargingWindow_justAfterAHalfHour_roundsUpEvenByAFractionOfASecond() {
        apiReturns(
                period("2024-01-15T13:00:00Z", 50, 0),
                period("2024-01-15T13:30:00Z", 50, 0));
        var from = ArgumentCaptor.forClass(Instant.class);

        serviceAt("2024-01-15T12:30:00.500Z").findOptimalChargingWindow(1);

        verify(client).fetchGeneration(from.capture(), org.mockito.ArgumentMatchers.any());
        assertThat(from.getValue()).isEqualTo(Instant.parse("2024-01-15T13:00:00Z"));
    }
}
