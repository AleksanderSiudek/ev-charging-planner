package com.energymix;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.ZoneId;

import javax.sql.DataSource;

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

    @Autowired
    private DataSource dataSource;

    @Test
    void contextLoads_andBindsConfiguration() {
        assertThat(properties.zone()).isEqualTo(ZoneId.of("Europe/London"));
        assertThat(properties.carbonApi().baseUrl()).isEqualTo("https://api.carbonintensity.org.uk");
        assertThat(properties.carbonApi().connectTimeout()).isEqualTo(Duration.ofSeconds(2));
        assertThat(properties.carbonApi().readTimeout()).isEqualTo(Duration.ofSeconds(5));
        assertThat(properties.cors().allowedOrigins()).containsExactly("http://localhost:5173");
    }

    @Test
    void connectsToTheTestDatabase() throws Exception {
        try (var connection = dataSource.getConnection()) {
            assertThat(connection.isValid(1)).isTrue();
            assertThat(connection.getMetaData().getURL()).startsWith("jdbc:h2:mem:");
        }
    }

    @Test
    void generationCacheIsConfigured() {
        assertThat(cacheManager.getCache("generation")).isNotNull();
    }
}
