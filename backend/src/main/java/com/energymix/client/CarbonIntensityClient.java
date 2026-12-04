package com.energymix.client;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;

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
        return List.copyOf(response.data());
    }
}
