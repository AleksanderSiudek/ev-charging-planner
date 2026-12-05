package com.energymix.service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import org.springframework.stereotype.Service;

import com.energymix.client.CarbonIntensityClient;
import com.energymix.config.EnergyMixProperties;
import com.energymix.exception.UpstreamUnavailableException;
import com.energymix.model.FuelType;
import com.energymix.model.api.FuelMix;
import com.energymix.model.api.GenerationPeriod;
import com.energymix.model.dto.ChargingWindowDto;
import com.energymix.model.dto.DayMixDto;

@Service
public class EnergyService {

    private static final Duration INTERVAL = Duration.ofMinutes(30);
    private static final int INTERVALS_PER_HOUR = 2;
    private static final int MIX_DAYS = 3;
    private static final Duration FORECAST_HORIZON = Duration.ofHours(48);

    private final CarbonIntensityClient client;
    private final Clock clock;
    private final ZoneId zone;

    public EnergyService(CarbonIntensityClient client, Clock clock, EnergyMixProperties properties) {
        this.client = client;
        this.clock = clock;
        this.zone = properties.zone();
    }

    public List<DayMixDto> getEnergyMix() {
        var today = LocalDate.now(clock.withZone(zone));
        var from = today.atStartOfDay(zone).toInstant();
        var to = today.plusDays(MIX_DAYS).atStartOfDay(zone).toInstant();

        // Group the 30-minute intervals by their date in UK time (TreeMap keeps the days in order).
        Map<LocalDate, List<GenerationPeriod>> periodsByDay = new TreeMap<>();
        for (GenerationPeriod period : client.fetchGeneration(from, to)) {
            var date = period.from().atZone(zone).toLocalDate();
            periodsByDay.computeIfAbsent(date, day -> new ArrayList<>()).add(period);
        }

        List<DayMixDto> days = new ArrayList<>();
        for (var day : periodsByDay.entrySet()) {
            var fuelAverages = averageByFuel(day.getValue());
            days.add(new DayMixDto(day.getKey(), fuelAverages, sumCleanFuels(fuelAverages)));
        }
        return days;
    }

    public ChargingWindowDto findOptimalChargingWindow(int durationHours) {
        var from = nextIntervalStart(clock.instant());
        // The client returns an unmodifiable list, so copy it before sorting.
        List<GenerationPeriod> periods = new ArrayList<>(client.fetchGeneration(from, from.plus(FORECAST_HORIZON)));
        periods.sort(Comparator.comparing(GenerationPeriod::from));

        int windowSize = durationHours * INTERVALS_PER_HOUR;
        int bestStart = -1;
        double bestSum = Double.NEGATIVE_INFINITY;

        // Try every window and keep the one with the most clean energy; ">" means the earliest one wins a tie.
        for (int start = 0; start + windowSize <= periods.size(); start++) {
            if (!hasNoGaps(periods, start, windowSize)) {
                continue;
            }
            double sum = 0;
            for (int i = start; i < start + windowSize; i++) {
                sum += cleanEnergyOf(periods.get(i));
            }
            if (sum > bestSum) {
                bestSum = sum;
                bestStart = start;
            }
        }

        if (bestStart < 0) {
            throw new UpstreamUnavailableException("Energy data provider returned too little forecast data");
        }
        var first = periods.get(bestStart);
        var last = periods.get(bestStart + windowSize - 1);
        return new ChargingWindowDto(first.from(), last.to(), bestSum / windowSize);
    }

    private Map<FuelType, Double> averageByFuel(List<GenerationPeriod> periods) {
        Map<FuelType, Double> totals = new EnumMap<>(FuelType.class);
        for (GenerationPeriod period : periods) {
            for (FuelMix mix : period.generationMix()) {
                totals.merge(mix.fuel(), mix.perc(), Double::sum);
            }
        }
        totals.replaceAll((fuel, total) -> total / periods.size());
        return totals;
    }

    private double sumCleanFuels(Map<FuelType, Double> fuelShares) {
        double sum = 0;
        for (var share : fuelShares.entrySet()) {
            if (share.getKey().isClean()) {
                sum += share.getValue();
            }
        }
        return sum;
    }

    private double cleanEnergyOf(GenerationPeriod period) {
        double sum = 0;
        for (FuelMix mix : period.generationMix()) {
            if (mix.fuel().isClean()) {
                sum += mix.perc();
            }
        }
        return sum;
    }

    /** The first half-hour boundary at or after the instant, so the best window never starts in the past. */
    private Instant nextIntervalStart(Instant instant) {
        long intervalSeconds = INTERVAL.toSeconds();
        long seconds = instant.getEpochSecond() + (instant.getNano() > 0 ? 1 : 0);
        return Instant.ofEpochSecond(Math.ceilDiv(seconds, intervalSeconds) * intervalSeconds);
    }

    /** A window is only valid if the API returned every interval in it: n intervals must span exactly n * 30 min. */
    private boolean hasNoGaps(List<GenerationPeriod> periods, int start, int windowSize) {
        var windowStart = periods.get(start).from();
        var windowEnd = periods.get(start + windowSize - 1).to();
        return Duration.between(windowStart, windowEnd).equals(INTERVAL.multipliedBy(windowSize));
    }
}
