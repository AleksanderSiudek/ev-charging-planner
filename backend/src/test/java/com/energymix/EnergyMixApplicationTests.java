package com.energymix;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.ZoneId;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cache.CacheManager;

import com.energymix.config.EnergyMixProperties;

@SpringBootTest
class EnergyMixApplicationTests {

    @Autowired
    private EnergyMixProperties properties;

    @Autowired
    private CacheManager cacheManager;

    @Test
    void contextLoads_andBindsConfiguration() {
        assertThat(properties.zone()).isEqualTo(ZoneId.of("Europe/London"));
        assertThat(properties.carbonApi().baseUrl()).isEqualTo("https://api.carbonintensity.org.uk");
        assertThat(properties.carbonApi().connectTimeout()).isEqualTo(Duration.ofSeconds(2));
        assertThat(properties.carbonApi().readTimeout()).isEqualTo(Duration.ofSeconds(5));
        assertThat(properties.cors().allowedOrigins()).containsExactly("http://localhost:5173");
    }

    @Test
    void generationCacheIsConfigured() {
        assertThat(cacheManager.getCache("generation")).isNotNull();
    }
}
