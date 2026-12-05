package com.energymix.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.transaction.annotation.Transactional;

import com.energymix.exception.ReservationInPastException;
import com.energymix.exception.ResourceNotFoundException;
import com.energymix.exception.SlotTakenException;
import com.energymix.model.dto.CreateReservationRequest;

/**
 * Runs against the real service, repositories and an in-memory database seeded by the Flyway migrations
 * (chargers 1-3). The clock is fixed at 09:00 so "the past" is deterministic; every test is rolled back.
 */
@SpringBootTest
@Transactional
@Import(ReservationServiceTest.FixedClockConfig.class)
class ReservationServiceTest {

    private static final Instant NOW = Instant.parse("2030-01-01T09:00:00Z");
    private static final Instant TEN = Instant.parse("2030-01-01T10:00:00Z");

    @TestConfiguration
    static class FixedClockConfig {
        @Bean
        @Primary
        Clock fixedClock() {
            return Clock.fixed(NOW, ZoneOffset.UTC);
        }
    }

    @Autowired
    private ReservationService service;

    private CreateReservationRequest request(long chargerId, Instant start, int hours) {
        return new CreateReservationRequest(chargerId, start, hours, "Alex Driver");
    }

    @Test
    void create_savesTheReservation_andEndsAfterTheRequestedHours() {
        var created = service.create(request(1, TEN, 3));

        assertThat(created.id()).isNotNull();
        assertThat(created.chargerId()).isEqualTo(1L);
        assertThat(created.chargerName()).isEqualTo("Charger A1");
        assertThat(created.driverName()).isEqualTo("Alex Driver");
        assertThat(created.startTime()).isEqualTo(TEN);
        assertThat(created.endTime()).isEqualTo(Instant.parse("2030-01-01T13:00:00Z"));
        assertThat(service.findAll()).extracting("id").contains(created.id());
    }

    @Test
    void create_rejectsAStartInThePast() {
        assertThatThrownBy(() -> service.create(request(1, NOW.minusSeconds(1), 1)))
                .isInstanceOf(ReservationInPastException.class);
    }

    @Test
    void create_allowsAStartExactlyNow() {
        assertThat(service.create(request(1, NOW, 1)).startTime()).isEqualTo(NOW);
    }

    @Test
    void create_rejectsAnUnknownCharger() {
        assertThatThrownBy(() -> service.create(request(999, TEN, 1)))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void create_rejectsAnOverlapThatStartsInsideTheExistingReservation() {
        service.create(request(1, TEN, 2)); // 10:00-12:00

        assertThatThrownBy(() -> service.create(request(1, TEN.plusSeconds(3600), 2))) // 11:00-13:00
                .isInstanceOf(SlotTakenException.class);
    }

    @Test
    void create_rejectsAnOverlapThatEndsInsideTheExistingReservation() {
        service.create(request(1, TEN, 2)); // 10:00-12:00

        assertThatThrownBy(() -> service.create(request(1, TEN.minusSeconds(3600), 2))) // 09:00-11:00
                .isInstanceOf(SlotTakenException.class);
    }

    @Test
    void create_rejectsANewReservationThatContainsTheExistingOne() {
        service.create(request(1, TEN, 1)); // 10:00-11:00

        assertThatThrownBy(() -> service.create(request(1, TEN.minusSeconds(3600), 3))) // 09:00-12:00
                .isInstanceOf(SlotTakenException.class);
    }

    @Test
    void create_rejectsANewReservationInsideTheExistingOne() {
        service.create(request(1, TEN, 4)); // 10:00-14:00

        assertThatThrownBy(() -> service.create(request(1, TEN.plusSeconds(3600), 1))) // 11:00-12:00
                .isInstanceOf(SlotTakenException.class);
    }

    @Test
    void create_rejectsTheExactSameTimeRange() {
        service.create(request(1, TEN, 2));

        assertThatThrownBy(() -> service.create(request(1, TEN, 2)))
                .isInstanceOf(SlotTakenException.class);
    }

    @Test
    void create_allowsBackToBackReservationsOnTheSameCharger() {
        service.create(request(1, TEN, 2)); // 10:00-12:00

        assertThat(service.create(request(1, TEN.plusSeconds(7200), 1)).startTime()) // 12:00-13:00
                .isEqualTo(Instant.parse("2030-01-01T12:00:00Z"));
        assertThat(service.create(request(1, TEN.minusSeconds(3600), 1)).endTime()) // 09:00-10:00
                .isEqualTo(TEN);
    }

    @Test
    void create_allowsTheSameTimeOnADifferentCharger() {
        service.create(request(1, TEN, 2));

        assertThat(service.create(request(2, TEN, 2)).chargerName()).isEqualTo("Charger B2");
    }

    @Test
    void findAll_returnsReservationsSortedByStartTime() {
        var late = service.create(request(1, TEN.plusSeconds(10 * 3600), 1));
        var early = service.create(request(2, TEN, 1));
        var middle = service.create(request(1, TEN.plusSeconds(3 * 3600), 1));

        assertThat(service.findAll()).extracting("id").containsExactly(early.id(), middle.id(), late.id());
    }

    @Test
    void cancel_removesTheReservation_andFreesTheSlot() {
        var created = service.create(request(1, TEN, 2));

        service.cancel(created.id());

        assertThat(service.findAll()).extracting("id").doesNotContain(created.id());
        assertThat(service.create(request(1, TEN, 2)).id()).isNotNull();
    }

    @Test
    void cancel_rejectsAnUnknownReservation() {
        assertThatThrownBy(() -> service.cancel(99_999L)).isInstanceOf(ResourceNotFoundException.class);
    }
}
