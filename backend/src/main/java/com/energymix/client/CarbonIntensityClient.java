package com.energymix.client;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import com.energymix.exception.UpstreamUnavailableException;
import com.energymix.model.api.FuelMix;
import com.energymix.model.api.GenerationPeriod;
import com.energymix.model.api.GenerationResponse;

@Component
public class CarbonIntensityClient {

    private static final Logger log = LoggerFactory.getLogger(CarbonIntensityClient.class);
    private static final Duration INTERVAL = Duration.ofMinutes(30);
    // the real shares add up to 99.7-100.2 because of rounding; much more means a doubled fuel
    private static final double MAX_TOTAL_PERCENT = 101;
    private static final DateTimeFormatter API_FORMAT = DateTimeFormatter
            .ofPattern("yyyy-MM-dd'T'HH:mm'Z'")
            .withZone(ZoneOffset.UTC);

    private final RestClient restClient;

    public CarbonIntensityClient(RestClient restClient) {
        this.restClient = restClient;
    }

    @Cacheable("generation")
    public List<GenerationPeriod> fetchGeneration(Instant from, Instant to) {
        // The API also returns the interval that ends exactly at "from", so start one minute later
        var apiFrom = API_FORMAT.format(from.plus(Duration.ofMinutes(1)));
        var apiTo = API_FORMAT.format(to);

        List<GenerationPeriod> received = download(apiFrom, apiTo);
        List<GenerationPeriod> usable = keepUsable(received, from, to);

        if (usable.size() < received.size()) {
            log.warn("Dropped {} unusable intervals out of {} for {} - {}",
                    received.size() - usable.size(), received.size(), apiFrom, apiTo);
        }
        if (usable.isEmpty()) {
            throw new UpstreamUnavailableException("Energy data provider returned no usable data");
        }
        return usable;
    }

    private List<GenerationPeriod> download(String apiFrom, String apiTo) {
        GenerationResponse response;
        try {
            response = restClient.get()
                    .uri("/generation/" + apiFrom + "/" + apiTo)
                    .retrieve()
                    .body(GenerationResponse.class);
        } catch (RestClientException e) {
            log.warn("Carbon Intensity API call failed for {} - {}: {}", apiFrom, apiTo, e.getMessage());
            throw new UpstreamUnavailableException("Energy data provider is currently unavailable", e);
        }

        if (response == null || response.data() == null || response.data().isEmpty()) {
            log.warn("Carbon Intensity API returned no data for {} - {}", apiFrom, apiTo);
            throw new UpstreamUnavailableException("Energy data provider returned no data");
        }
        return response.data();
    }

    private List<GenerationPeriod> keepUsable(List<GenerationPeriod> periods, Instant from, Instant to) {
        List<GenerationPeriod> usable = new ArrayList<>();
        Set<Instant> seenStarts = new HashSet<>();
        for (GenerationPeriod period : periods) {
            if (isUsable(period, from, to) && seenStarts.add(period.from())) {
                usable.add(period);
            }
        }
        return List.copyOf(usable);
    }

    private static boolean isUsable(GenerationPeriod period, Instant from, Instant to) {
        boolean insideRange = !period.from().isBefore(from) && !period.to().isAfter(to);
        boolean halfAnHour = Duration.between(period.from(), period.to()).equals(INTERVAL);
        return insideRange && halfAnHour && hasValidShares(period);
    }

    private static boolean hasValidShares(GenerationPeriod period) {
        if (period.generationMix().isEmpty()) {
            return false;
        }
        double total = 0;
        for (FuelMix mix : period.generationMix()) {
            if (!Double.isFinite(mix.perc()) || mix.perc() < 0 || mix.perc() > 100) {
                return false;
            }
            total += mix.perc();
        }
        return total <= MAX_TOTAL_PERCENT;
    }
}
