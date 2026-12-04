package com.energymix;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class EnergyMixApplication {
    public static void main(String[] args) {
        SpringApplication.run(EnergyMixApplication.class, args);
    }
}
