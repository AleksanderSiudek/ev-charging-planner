package com.energymix.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.energymix.model.entity.Charger;

import jakarta.persistence.LockModeType;

public interface ChargerRepository extends JpaRepository<Charger, Long> {

    /** Locks the charger row until the transaction ends, so concurrent bookings of one charger run one by one. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Charger c where c.id = :id")
    Optional<Charger> findByIdForUpdate(@Param("id") Long id);
}
