package com.energymix.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

/** Uses the in-memory database seeded by the Flyway migrations, so it also proves the seed data is served. */
@SpringBootTest
@AutoConfigureMockMvc
class ChargerControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void listsTheSeededChargers() throws Exception {
        mockMvc.perform(get("/api/chargers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].id").isNumber())
                .andExpect(jsonPath("$[0].name").value("Charger A1"))
                .andExpect(jsonPath("$[0].location").value("Kings Cross, London"))
                .andExpect(jsonPath("$[2].name").value("Charger C3"));
    }

    @Test
    void chargersEndpoint_rejectsPost_withTheSameErrorShape() throws Exception {
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/chargers"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.code").value("METHOD_NOT_ALLOWED"));
    }
}
