package com.energymix.client;

import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;

import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import com.energymix.model.api.GenerationResponse;

@Component
public class CarbonIntensityClient {
    private final RestClient restClient;

    public CarbonIntensityClient(RestClient restClient) {
        this.restClient = restClient;
    }

    public GenerationResponse fetchGeneration(OffsetDateTime from, OffsetDateTime to) {
        var formatter = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mmX");
        var fromStr = from.format(formatter);
        var toStr = to.format(formatter);
        var result = restClient.get().uri("/generation/" + fromStr + "/" + toStr).retrieve()
                .body(GenerationResponse.class);
        return result;

    }

}
