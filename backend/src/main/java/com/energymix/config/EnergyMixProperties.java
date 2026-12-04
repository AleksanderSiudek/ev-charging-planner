package com.energymix.config;

import java.time.Duration;
import java.time.ZoneId;
import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "energymix")
public record EnergyMixProperties(ZoneId zone, CarbonApi carbonApi, Cors cors) {

    public record CarbonApi(String baseUrl, Duration connectTimeout, Duration readTimeout) {
    }

    public record Cors(List<String> allowedOrigins) {
    }
}
