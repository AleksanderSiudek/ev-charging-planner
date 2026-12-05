package com.energymix.client;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.time.Instant;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import com.energymix.exception.UpstreamUnavailableException;

@SpringJUnitConfig(CarbonIntensityClientCachingTest.Config.class)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class CarbonIntensityClientCachingTest {

    private static final String URL = "https://api.test/generation/2024-01-15T00:01Z/2024-01-15T01:00Z";
    private static final String BODY =
            "{\"data\":[{\"from\":\"2024-01-15T00:00Z\",\"to\":\"2024-01-15T00:30Z\","
                    + "\"generationmix\":[{\"fuel\":\"wind\",\"perc\":50}]}]}";
    private static final Instant FROM = Instant.parse("2024-01-15T00:00:00Z");
    private static final Instant TO = Instant.parse("2024-01-15T01:00:00Z");

    @Configuration
    @EnableCaching
    static class Config {
        @Bean
        RestClient.Builder restClientBuilder() {
            return RestClient.builder().baseUrl("https://api.test");
        }

        @Bean
        MockRestServiceServer server(RestClient.Builder builder) {
            return MockRestServiceServer.bindTo(builder).build();
        }

        @Bean
        CacheManager cacheManager() {
            return new CaffeineCacheManager("generation");
        }

        @Bean
        CarbonIntensityClient client(RestClient.Builder builder, MockRestServiceServer server) {
            return new CarbonIntensityClient(builder.build());
        }
    }

    @Autowired
    private MockRestServiceServer server;

    @Autowired
    private CarbonIntensityClient client;

    @Test
    void fetchGeneration_callsTheApiOnce_forTheSameRange() {
        server.expect(requestTo(URL)).andRespond(withSuccess(BODY, MediaType.APPLICATION_JSON));

        var first = client.fetchGeneration(FROM, TO);
        var second = client.fetchGeneration(FROM, TO);

        assertThat(second).isEqualTo(first);
        server.verify();
    }

    @Test
    void fetchGeneration_doesNotCacheFailures() {
        server.expect(requestTo(URL)).andRespond(withServerError());
        server.expect(requestTo(URL)).andRespond(withSuccess(BODY, MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> client.fetchGeneration(FROM, TO)).isInstanceOf(UpstreamUnavailableException.class);
        assertThat(client.fetchGeneration(FROM, TO)).hasSize(1);
        server.verify();
    }
}
