package com.energymix.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    // Allows the frontend (different port/domain) to call our /api/* endpoints
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins("*")
                .allowedMethods("GET");
    }

    // RestClient is the modern (Spring 6.1+) synchronous HTTP client.
    // Exposed as a @Bean so all classes can reuse it via DI.
    @Bean
    public RestClient restClient() {
        return RestClient.builder()
                .baseUrl("https://api.carbonintensity.org.uk")
                .defaultHeader("Accept", "application/json")
                .build();
    }
}
