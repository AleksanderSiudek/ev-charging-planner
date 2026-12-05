package com.energymix.service;

import java.time.Clock;
import java.time.Duration;
import java.util.List;

import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.energymix.exception.ReservationInPastException;
import com.energymix.exception.ResourceNotFoundException;
import com.energymix.exception.SlotTakenException;
import com.energymix.model.dto.CreateReservationRequest;
import com.energymix.model.dto.ReservationDto;
import com.energymix.model.entity.Reservation;
import com.energymix.repository.ChargerRepository;
import com.energymix.repository.ReservationRepository;

@Service
public class ReservationService {

    private final ReservationRepository reservationRepository;
    private final ChargerRepository chargerRepository;
    private final Clock clock;

    public ReservationService(ReservationRepository reservationRepository,
            ChargerRepository chargerRepository,
            Clock clock) {
        this.reservationRepository = reservationRepository;
        this.chargerRepository = chargerRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<ReservationDto> findAll() {
        return reservationRepository.findAll(Sort.by("startTime")).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public ReservationDto create(CreateReservationRequest request) {
        var charger = chargerRepository.findByIdForUpdate(request.chargerId())
                .orElseThrow(() -> new ResourceNotFoundException("Charger not found"));
        if (request.startTime().isBefore(clock.instant())) {
            throw new ReservationInPastException("Reservation cannot start in the past");
        }
        var endTime = request.startTime().plus(Duration.ofHours(request.durationHours()));

        if (reservationRepository.existsByChargerIdAndStartTimeLessThanAndEndTimeGreaterThan(request.chargerId(),
                endTime, request.startTime())) {
            throw new SlotTakenException("This charger is already reserved in that time range");
        }

        var reservation = new Reservation(charger, request.driverName(), request.startTime(), endTime);
        return toDto(reservationRepository.save(reservation));
    }

    @Transactional
    public void cancel(Long id) {
        if (!reservationRepository.existsById(id)) {
            throw new ResourceNotFoundException("Reservation not found");
        }
        reservationRepository.deleteById(id);
    }

    private ReservationDto toDto(Reservation reservation) {
        var charger = reservation.getCharger();
        return new ReservationDto(
                reservation.getId(),
                charger.getId(),
                charger.getName(),
                reservation.getDriverName(),
                reservation.getStartTime(),
                reservation.getEndTime());
    }
}
