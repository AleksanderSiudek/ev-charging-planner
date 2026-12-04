package com.energymix.config;

import java.time.Clock;

import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
@EnableCaching
public class ClientConfig {

    @Bean
    RestClient restClient(EnergyMixProperties properties) {
        var api = properties.carbonApi();
        var requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(api.connectTimeout());
        requestFactory.setReadTimeout(api.readTimeout());
        return RestClient.builder()
                .baseUrl(api.baseUrl())
                .defaultHeader("Accept", "application/json")
                .requestFactory(requestFactory)
                .build();
    }

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }
}
