package com.energymix.client;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import com.energymix.exception.UpstreamUnavailableException;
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

        var usable = List.copyOf(response.data().stream()
                .filter(period -> isUsable(period, from, to))
                .collect(Collectors.toMap(GenerationPeriod::from, Function.identity(), (first, duplicate) -> first,
                        LinkedHashMap::new))
                .values());
        if (usable.size() < response.data().size()) {
            log.warn("Dropped {} unusable intervals out of {} for {} - {}",
                    response.data().size() - usable.size(), response.data().size(), apiFrom, apiTo);
        }
        if (usable.isEmpty()) {
            throw new UpstreamUnavailableException("Energy data provider returned no usable data");
        }
        return usable;
    }

    /**
     * We do not trust the upstream blindly: a wrong interval would silently distort the averages or the best
     * window, so only well-formed intervals inside the requested range are kept (the callers already cope with gaps).
     */
    private static boolean isUsable(GenerationPeriod period, Instant from, Instant to) {
        return !period.from().isBefore(from)
                && !period.to().isAfter(to)
                && Duration.between(period.from(), period.to()).equals(INTERVAL)
                && !period.generationMix().isEmpty()
                && period.generationMix().stream()
                        .allMatch(mix -> Double.isFinite(mix.perc()) && mix.perc() >= 0 && mix.perc() <= 100);
    }
}
