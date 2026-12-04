import type { Reservation } from '../types';
import { ukParts } from './time';

export const MINUTES_PER_DAY = 24 * 60;

export interface CalendarSegment {
  reservation: Reservation;
  day: string;         // UK calendar day this piece belongs to, "2024-07-15"
  startMinute: number; // minutes since UK midnight
  endMinute: number;
  lane: number;        // column inside the day when reservations overlap in time
  laneCount: number;
}

type UnplacedSegment = Omit<CalendarSegment, 'lane' | 'laneCount'>;

export function addDays(day: string, amount: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function mondayOf(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(day, -((weekday + 6) % 7));
}

export function weekDays(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Splits reservations into per-day pieces (a reservation can cross midnight) and lays out overlapping ones side by side. */
export function buildSegments(reservations: Reservation[], days: string[]): CalendarSegment[] {
  return days.flatMap(day => {
    const pieces: UnplacedSegment[] = [];
    for (const reservation of reservations) {
      const start = ukParts(reservation.startTime);
      const end = ukParts(reservation.endTime);
      if (day < start.date || day > end.date) continue;

      const startMinute = day === start.date ? start.minutes : 0;
      const endMinute = day === end.date ? end.minutes : MINUTES_PER_DAY;
      if (endMinute > startMinute) pieces.push({ reservation, day, startMinute, endMinute });
    }
    return assignLanes(pieces);
  });
}

function assignLanes(pieces: UnplacedSegment[]): CalendarSegment[] {
  const sorted = [...pieces].sort((a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute);
  const placed: CalendarSegment[] = [];

  let cluster: CalendarSegment[] = [];
  let clusterEnd = -1;
  let laneEnds: number[] = [];

  const closeCluster = () => {
    const laneCount = laneEnds.length;
    placed.push(...cluster.map(segment => ({ ...segment, laneCount })));
    cluster = [];
    clusterEnd = -1;
    laneEnds = [];
  };

  for (const piece of sorted) {
    if (cluster.length > 0 && piece.startMinute >= clusterEnd) closeCluster();

    let lane = laneEnds.findIndex(end => end <= piece.startMinute);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(piece.endMinute);
    } else {
      laneEnds[lane] = piece.endMinute;
    }
    cluster.push({ ...piece, lane, laneCount: 1 });
    clusterEnd = Math.max(clusterEnd, piece.endMinute);
  }
  if (cluster.length > 0) closeCluster();

  return placed;
}
