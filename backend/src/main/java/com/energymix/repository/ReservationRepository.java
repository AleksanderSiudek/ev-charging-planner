package com.energymix.repository;

import java.time.Instant;

import org.springframework.data.jpa.repository.JpaRepository;

import com.energymix.model.entity.Reservation;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    /**
     * Whether the charger has a reservation overlapping [newStart, newEnd). The comparisons are strict, so
     * back-to-back bookings do not overlap. Parameters bind by position: the first time compared is
     * {@code startTime < newEnd}, the second {@code endTime > newStart}, hence {@code newEnd} comes first.
     */
    boolean existsByChargerIdAndStartTimeLessThanAndEndTimeGreaterThan(Long chargerId, Instant newEnd, Instant newStart);
}
