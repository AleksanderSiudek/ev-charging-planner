package com.energymix.model.entity;

import java.time.Instant;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "reservations")
public class Reservation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "charger_id")
    private Charger charger;

    private String driverName;
    private Instant startTime;
    private Instant endTime;

    protected Reservation() {
    }

    public Reservation(Charger charger, String driverName, Instant startTime, Instant endTime) {
        this.charger = charger;
        this.driverName = driverName;
        this.startTime = startTime;
        this.endTime = endTime;
    }

    public Long getId() {
        return id;
    }

    public Charger getCharger() {
        return charger;
    }

    public String getDriverName() {
        return driverName;
    }

    public Instant getStartTime() {
        return startTime;
    }

    public Instant getEndTime() {
        return endTime;
    }
}
