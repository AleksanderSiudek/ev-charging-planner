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
    private static final DateTimeFormatter API_FORMAT = DateTimeFormatter
            .ofPattern("yyyy-MM-dd'T'HH:mm'Z'")
            .withZone(ZoneOffset.UTC);

    private final RestClient restClient;

    public CarbonIntensityClient(RestClient restClient) {
        this.restClient = restClient;
    }

    /**
     * Returns the 30-minute intervals that start at or after {@code from} and end at or before {@code to}.
     * Results are cached; failures are not.
     */
    @Cacheable("generation")
    public List<GenerationPeriod> fetchGeneration(Instant from, Instant to) {
        // The API also returns the interval that *ends* exactly at "from", so nudge the start
        // by a minute to get an inclusive start boundary. "to" already means "last interval ends here".
        var apiFrom = API_FORMAT.format(from.plus(Duration.ofMinutes(1)));
        var apiTo = API_FORMAT.format(to);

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

        // A bad interval is skipped, and so is a second interval with the same start.
        List<GenerationPeriod> usable = new ArrayList<>();
        Set<Instant> seenStarts = new HashSet<>();
        for (GenerationPeriod period : response.data()) {
            if (isUsable(period, from, to) && seenStarts.add(period.from())) {
                usable.add(period);
            }
        }
        if (usable.size() < response.data().size()) {
            log.warn("Dropped {} unusable intervals out of {} for {} - {}",
                    response.data().size() - usable.size(), response.data().size(), apiFrom, apiTo);
        }
        if (usable.isEmpty()) {
            throw new UpstreamUnavailableException("Energy data provider returned no usable data");
        }
        return List.copyOf(usable);
    }

    /** We do not trust the upstream blindly: a wrong interval would distort the averages or the best window. */
    private static boolean isUsable(GenerationPeriod period, Instant from, Instant to) {
        if (period.from().isBefore(from) || period.to().isAfter(to)) {
            return false;
        }
        if (!Duration.between(period.from(), period.to()).equals(INTERVAL)) {
            return false;
        }
        if (period.generationMix().isEmpty()) {
            return false;
        }
        for (FuelMix mix : period.generationMix()) {
            if (!Double.isFinite(mix.perc()) || mix.perc() < 0 || mix.perc() > 100) {
                return false;
            }
        }
        return true;
    }
}
