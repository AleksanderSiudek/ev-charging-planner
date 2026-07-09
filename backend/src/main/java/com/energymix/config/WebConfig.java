package com.energymix.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    // Pozwala frontendowi (inny port / domena) wywoływać nasze /api/* endpointy
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins("*")
                .allowedMethods("GET");
    }

    // RestClient to nowoczesny (Spring 6.1+) synchroniczny klient HTTP.
    // Wstrzyknięty jako @Bean, żeby wszystkie klasy mogły go reużywać przez DI.
    @Bean
    public RestClient restClient() {
        return RestClient.builder()
                .baseUrl("https://api.carbonintensity.org.uk")
                .defaultHeader("Accept", "application/json")
                .build();
    }
}
