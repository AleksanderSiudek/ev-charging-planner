package com.energymix.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import com.energymix.config.EnergyMixProperties;
import com.energymix.exception.ReservationInPastException;
import com.energymix.exception.ResourceNotFoundException;
import com.energymix.exception.SlotTakenException;
import com.energymix.model.dto.CreateReservationRequest;
import com.energymix.model.dto.ReservationDto;
import com.energymix.service.ReservationService;

@WebMvcTest(ReservationController.class)
@Import(ReservationControllerTest.FixedClockConfig.class)
class ReservationControllerTest {

    @TestConfiguration
    @EnableConfigurationProperties(EnergyMixProperties.class)
    static class FixedClockConfig {
        @Bean
        Clock clock() {
            return Clock.fixed(Instant.parse("2030-01-01T09:00:00Z"), ZoneOffset.UTC);
        }
    }

    private static final String VALID_BODY = body("1", "\"2030-01-01T10:00:00Z\"", "2", "\"Alex Driver\"");

    private static final ReservationDto CREATED = new ReservationDto(
            7L, 1L, "Charger A1", "Alex Driver",
            Instant.parse("2030-01-01T10:00:00Z"), Instant.parse("2030-01-01T12:00:00Z"));

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private ReservationService reservationService;

    private static String body(String chargerId, String startTime, String durationHours, String driverName) {
        return """
                {"chargerId": %s, "startTime": %s, "durationHours": %s, "driverName": %s}
                """.formatted(chargerId, startTime, durationHours, driverName);
    }

    static Stream<String> invalidBodies() {
        var start = "\"2030-01-01T10:00:00Z\"";
        var name = "\"Alex\"";
        return Stream.of(
                body("1", start, "0", name),
                body("1", start, "7", name),
                body("1", start, "2.5", name),
                body("1", start, "\"two\"", name),
                body("1", start, "null", name),
                body("1", start, "2", "\" \""),
                body("1", start, "2", "\"" + "x".repeat(51) + "\""),
                body("1", start, "2", "null"),
                body("null", start, "2", name),
                body("1", "null", "2", name),
                body("1", "\"tomorrow at ten\"", "2", name),
                "not json at all");
    }

    @Test
    void create_returns201WithTheReservation() throws Exception {
        when(reservationService.create(any())).thenReturn(CREATED);

        mockMvc.perform(post("/api/reservations").contentType(MediaType.APPLICATION_JSON).content(VALID_BODY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(7))
                .andExpect(jsonPath("$.chargerId").value(1))
                .andExpect(jsonPath("$.chargerName").value("Charger A1"))
                .andExpect(jsonPath("$.driverName").value("Alex Driver"))
                .andExpect(jsonPath("$.startTime").value("2030-01-01T10:00:00Z"))
                .andExpect(jsonPath("$.endTime").value("2030-01-01T12:00:00Z"));

        verify(reservationService).create(new CreateReservationRequest(
                1L, Instant.parse("2030-01-01T10:00:00Z"), 2, "Alex Driver"));
    }

    @ParameterizedTest
    @MethodSource("invalidBodies")
    void create_rejectsInvalidInput_withoutCallingTheService(String invalidBody) throws Exception {
        mockMvc.perform(post("/api/reservations").contentType(MediaType.APPLICATION_JSON).content(invalidBody))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.code").value("INVALID_PARAMETER"));

        verifyNoInteractions(reservationService);
    }

    @Test
    void create_takenSlot_returns409() throws Exception {
        when(reservationService.create(any())).thenThrow(new SlotTakenException("Slot is taken"));

        mockMvc.perform(post("/api/reservations").contentType(MediaType.APPLICATION_JSON).content(VALID_BODY))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.code").value("SLOT_TAKEN"))
                .andExpect(jsonPath("$.message").value("Slot is taken"));
    }

    @Test
    void create_pastStart_returns400WithItsOwnCode() throws Exception {
        when(reservationService.create(any())).thenThrow(new ReservationInPastException("In the past"));

        mockMvc.perform(post("/api/reservations").contentType(MediaType.APPLICATION_JSON).content(VALID_BODY))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("RESERVATION_IN_PAST"));
    }

    @Test
    void create_unknownCharger_returns404() throws Exception {
        when(reservationService.create(any())).thenThrow(new ResourceNotFoundException("Charger not found"));

        mockMvc.perform(post("/api/reservations").contentType(MediaType.APPLICATION_JSON).content(VALID_BODY))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void list_returns200WithAllReservations() throws Exception {
        when(reservationService.findAll()).thenReturn(List.of(CREATED));

        mockMvc.perform(get("/api/reservations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(7));
    }

    @Test
    void cancel_returns204WithNoBody() throws Exception {
        mockMvc.perform(delete("/api/reservations/7"))
                .andExpect(status().isNoContent())
                .andExpect(content().string(""));

        verify(reservationService).cancel(7L);
    }

    @Test
    void cancel_unknownReservation_returns404() throws Exception {
        doThrow(new ResourceNotFoundException("Reservation not found")).when(reservationService).cancel(99L);

        mockMvc.perform(delete("/api/reservations/99"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void cancel_nonNumericId_returns400() throws Exception {
        mockMvc.perform(delete("/api/reservations/abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_PARAMETER"));

        verifyNoInteractions(reservationService);
    }

    @Test
    void reservationsEndpoint_rejectsPut_withTheSameErrorShape() throws Exception {
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/reservations/7"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.code").value("METHOD_NOT_ALLOWED"));
    }
}
