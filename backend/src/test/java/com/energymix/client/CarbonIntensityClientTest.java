package com.energymix.client;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.net.SocketTimeoutException;
import java.time.Instant;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import com.energymix.exception.UpstreamUnavailableException;
import com.energymix.model.FuelType;

class CarbonIntensityClientTest {

    private static final String URL = "https://api.test/generation/2024-01-15T00:01Z/2024-01-15T01:00Z";
    private static final Instant FROM = Instant.parse("2024-01-15T00:00:00Z");
    private static final Instant TO = Instant.parse("2024-01-15T01:00:00Z");

    private MockRestServiceServer server;
    private CarbonIntensityClient client;

    @BeforeEach
    void setUp() {
        var builder = RestClient.builder().baseUrl("https://api.test");
        server = MockRestServiceServer.bindTo(builder).build();
        client = new CarbonIntensityClient(builder.build());
    }

    @Test
    void fetchGeneration_parsesTheRealApiShape() {
        server.expect(requestTo(URL)).andExpect(method(HttpMethod.GET)).andRespond(withSuccess("""
                {"data":[
                  {"from":"2024-01-15T00:00Z","to":"2024-01-15T00:30Z","generationmix":[
                    {"fuel":"wind","perc":29.1},{"fuel":"gas","perc":40},{"fuel":"geothermal","perc":1.5}]},
                  {"from":"2024-01-15T00:30Z","to":"2024-01-15T01:00Z","generationmix":[
                    {"fuel":"solar","perc":2}]}
                ]}""", MediaType.APPLICATION_JSON));

        var periods = client.fetchGeneration(FROM, TO);

        assertThat(periods).hasSize(2);
        assertThat(periods.get(0).from()).isEqualTo(Instant.parse("2024-01-15T00:00:00Z"));
        assertThat(periods.get(0).to()).isEqualTo(Instant.parse("2024-01-15T00:30:00Z"));
        assertThat(periods.get(0).generationMix()).extracting(mix -> mix.fuel())
                .containsExactly(FuelType.WIND, FuelType.GAS, FuelType.OTHER); // unknown fuel -> OTHER
        assertThat(periods.get(0).generationMix().get(0).perc()).isEqualTo(29.1);
        server.verify();
    }

    @Test
    void fetchGeneration_nudgesTheStartByOneMinute_toExcludeThePreviousInterval() {
        server.expect(requestTo(URL)).andRespond(withSuccess(
                "{\"data\":[{\"from\":\"2024-01-15T00:00Z\",\"to\":\"2024-01-15T00:30Z\",\"generationmix\":[]}]}",
                MediaType.APPLICATION_JSON));

        client.fetchGeneration(FROM, TO);

        server.verify();
    }

    @Test
    void fetchGeneration_translatesServerErrors() {
        server.expect(requestTo(URL)).andRespond(withServerError());

        assertThatThrownBy(() -> client.fetchGeneration(FROM, TO))
                .isInstanceOf(UpstreamUnavailableException.class);
    }

    @Test
    void fetchGeneration_translatesTimeouts() {
        server.expect(requestTo(URL)).andRespond(request -> {
            throw new SocketTimeoutException("Read timed out");
        });

        assertThatThrownBy(() -> client.fetchGeneration(FROM, TO))
                .isInstanceOf(UpstreamUnavailableException.class);
    }

    @Test
    void fetchGeneration_translatesMalformedJson() {
        server.expect(requestTo(URL)).andRespond(withSuccess("<html>oops</html>", MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> client.fetchGeneration(FROM, TO))
                .isInstanceOf(UpstreamUnavailableException.class);
    }

    @Test
    void fetchGeneration_rejectsAnEmptyBody() {
        server.expect(requestTo(URL)).andRespond(withSuccess());

        assertThatThrownBy(() -> client.fetchGeneration(FROM, TO))
                .isInstanceOf(UpstreamUnavailableException.class);
    }

    @Test
    void fetchGeneration_rejectsAnEmptyDataList() {
        server.expect(requestTo(URL)).andRespond(withSuccess("{\"data\":[]}", MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> client.fetchGeneration(FROM, TO))
                .isInstanceOf(UpstreamUnavailableException.class);
    }
}
