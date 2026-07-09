package com.energymix.service;

import com.energymix.client.CarbonIntensityClient;
import com.energymix.model.api.FuelMix;
import com.energymix.model.api.GenerationPeriod;
import com.energymix.model.dto.ChargingWindowDto;
import com.energymix.model.dto.DayMixDto;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class EnergyService {

    static final Set<String> CLEAN_FUELS = Set.of("biomass", "nuclear", "hydro", "wind", "solar");

    private final CarbonIntensityClient client;

    public EnergyService(CarbonIntensityClient client) {
        this.client = client;

    }

    public List<DayMixDto> getEnergyMix() {

        var today = LocalDate.now(ZoneOffset.UTC);
        // +1 minute: the Carbon Intensity API treats "from" as an inclusive boundary
        // and also returns the interval ending exactly at midnight (i.e. the last
        // interval of the previous day) when "from" is exactly 00:00.
        var from = today.atStartOfDay().atOffset(ZoneOffset.UTC).plusMinutes(1);
        var to = from.plusDays(2).withHour(23).withMinute(30);
        var periods = client.fetchGeneration(from, to);

        var result = periods.data().stream().collect(Collectors.groupingBy(
                period -> OffsetDateTime.parse(period.from()).atZoneSameInstant(ZoneOffset.UTC).toLocalDate()));
        return result.entrySet().stream().map(entry -> {
            var date = entry.getKey();
            var dayPeriods = entry.getValue();
            Map<String, Double> fuelAverages = dayPeriods.stream()
                    .flatMap(period -> period.generationMix().stream())
                    .collect(Collectors.groupingBy(FuelMix::fuel, Collectors.averagingDouble(FuelMix::perc)));

            double cleanEnergyPercentage = fuelAverages.entrySet().stream()
                    .filter(e -> CLEAN_FUELS.contains(e.getKey()))
                    .mapToDouble(Map.Entry::getValue)
                    .sum();

            return new DayMixDto(date.toString(), fuelAverages, cleanEnergyPercentage);
        })
                .sorted(Comparator.comparing(DayMixDto::date))
                .toList();

    }

    public ChargingWindowDto findOptimalChargingWindow(int durationHours) {

        if (durationHours < 1 || durationHours > 6) {
            throw new IllegalArgumentException("duration hours must be between 1 and 6");
        }
        var now = OffsetDateTime.now(ZoneOffset.UTC);
        int minute;
        if (now.getMinute() >= 30) {
            minute = 30;
        } else {
            minute = 0;
        }
        var from = now.withMinute(minute).withSecond(0).withNano(0);
        var to = from.plusHours(48);
        var periods = client.fetchGeneration(from, to);
        var cleanPercentage = periods.data().stream().map(this::cleanEnergyOf).toList();
        double currentSum = 0;
        int windowSize = durationHours * 2;
        for (int i = 0; i < windowSize; i++) {
            currentSum += cleanPercentage.get(i);
        }
        double maxSum = currentSum;
        int bestStart = 0;
        for (int i = 1; i <= cleanPercentage.size() - windowSize; i++) {

            double leaving = cleanPercentage.get(i - 1);
            double entering = cleanPercentage.get(i + windowSize - 1);
            currentSum = currentSum - leaving + entering;
            if (currentSum > maxSum) {
                maxSum = currentSum;
                bestStart = i;
            }

        }
        return new ChargingWindowDto(
                periods.data().get(bestStart).from(),
                periods.data().get(bestStart + windowSize - 1).to(),
                maxSum / windowSize);
    }

    double cleanEnergyOf(GenerationPeriod period) {
        return period.generationMix().stream()
                .filter(fm -> CLEAN_FUELS.contains(fm.fuel()))
                .mapToDouble(FuelMix::perc)
                .sum();
    }
}
