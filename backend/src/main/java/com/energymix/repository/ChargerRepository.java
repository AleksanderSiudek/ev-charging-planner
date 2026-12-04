package com.energymix.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.energymix.model.entity.Charger;

public interface ChargerRepository extends JpaRepository<Charger, Long> {
}
