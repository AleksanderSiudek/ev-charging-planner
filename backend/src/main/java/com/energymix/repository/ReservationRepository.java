package com.energymix.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.energymix.model.entity.Reservation;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {
}
