package com.energymix.service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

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

        return groupByLocalDate(client.fetchGeneration(from, to)).entrySet().stream()
                .map(day -> toDayMix(day.getKey(), day.getValue()))
                .toList();
    }

    public ChargingWindowDto findOptimalChargingWindow(int durationHours) {
        var from = floorToInterval(clock.instant());
        var periods = client.fetchGeneration(from, from.plus(FORECAST_HORIZON)).stream()
                .sorted(Comparator.comparing(GenerationPeriod::from))
                .toList();

        int windowSize = durationHours * INTERVALS_PER_HOUR;
        int bestStart = findBestWindowStart(periods, windowSize);

        var first = periods.get(bestStart);
        var last = periods.get(bestStart + windowSize - 1);
        return new ChargingWindowDto(first.from(), last.to(), averageCleanEnergy(periods, bestStart, windowSize));
    }

    private Map<LocalDate, List<GenerationPeriod>> groupByLocalDate(List<GenerationPeriod> periods) {
        return periods.stream().collect(Collectors.groupingBy(
                period -> period.from().atZone(zone).toLocalDate(),
                TreeMap::new,
                Collectors.toList()));
    }

    private DayMixDto toDayMix(LocalDate date, List<GenerationPeriod> dayPeriods) {
        var fuelAverages = averageByFuel(dayPeriods);
        return new DayMixDto(date, fuelAverages, sumCleanFuels(fuelAverages));
    }

    private Map<FuelType, Double> averageByFuel(List<GenerationPeriod> periods) {
        Map<FuelType, Double> totals = new EnumMap<>(FuelType.class);
        periods.forEach(period -> period.generationMix()
                .forEach(mix -> totals.merge(mix.fuel(), mix.perc(), Double::sum)));
        totals.replaceAll((fuel, total) -> total / periods.size());
        return totals;
    }

    private double sumCleanFuels(Map<FuelType, Double> fuelShares) {
        return fuelShares.entrySet().stream()
                .filter(entry -> entry.getKey().isClean())
                .mapToDouble(Map.Entry::getValue)
                .sum();
    }

    private double cleanEnergyOf(GenerationPeriod period) {
        return period.generationMix().stream()
                .filter(mix -> mix.fuel().isClean())
                .mapToDouble(FuelMix::perc)
                .sum();
    }

    private Instant floorToInterval(Instant instant) {
        long intervalSeconds = INTERVAL.toSeconds();
        return Instant.ofEpochSecond(Math.floorDiv(instant.getEpochSecond(), intervalSeconds) * intervalSeconds);
    }

    /** Sliding window over the clean-energy share of each interval; the earliest best window wins. */
    private int findBestWindowStart(List<GenerationPeriod> periods, int windowSize) {
        if (periods.size() < windowSize) {
            throw notEnoughData();
        }
        double[] clean = periods.stream().mapToDouble(this::cleanEnergyOf).toArray();

        double windowSum = sumOfFirstWindow(clean, windowSize);

        int bestStart = -1;
        double bestSum = Double.NEGATIVE_INFINITY;
        for (int start = 0; start + windowSize <= periods.size(); start++) {
            if (start > 0) {
                windowSum += clean[start + windowSize - 1] - clean[start - 1];
            }
            if (isContiguous(periods, start, windowSize) && windowSum > bestSum) {
                bestSum = windowSum;
                bestStart = start;
            }
        }
        if (bestStart < 0) {
            throw notEnoughData();
        }
        return bestStart;
    }

    private double sumOfFirstWindow(double[] values, int windowSize) {
        return Arrays.stream(values, 0, windowSize).sum();
    }

    /** A window is only valid if the API returned every interval in it (no gaps). */
    private boolean isContiguous(List<GenerationPeriod> periods, int start, int windowSize) {
        var windowStart = periods.get(start).from();
        var windowEnd = periods.get(start + windowSize - 1).to();
        return Duration.between(windowStart, windowEnd).equals(INTERVAL.multipliedBy(windowSize));
    }

    private double averageCleanEnergy(List<GenerationPeriod> periods, int start, int windowSize) {
        return periods.subList(start, start + windowSize).stream()
                .mapToDouble(this::cleanEnergyOf)
                .average()
                .orElseThrow(EnergyService::notEnoughData);
    }

    private static UpstreamUnavailableException notEnoughData() {
        return new UpstreamUnavailableException("Energy data provider returned too little forecast data");
    }
}
