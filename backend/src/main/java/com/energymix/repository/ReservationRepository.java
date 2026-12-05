package com.energymix.repository;

import java.time.Instant;

import org.springframework.data.jpa.repository.JpaRepository;

import com.energymix.model.entity.Reservation;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    boolean existsByChargerIdAndStartTimeLessThanAndEndTimeGreaterThan(Long chargerId, Instant newEnd, Instant newStart);
}
