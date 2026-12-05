import type { Reservation } from '../types';

const HEADER = ['id', 'charger', 'start', 'end', 'hours', 'driver'];

// A cell starting with one of these (after optional whitespace) can be executed as a formula by spreadsheet apps.
const FORMULA_PREFIX = /^\s*[=+\-@]|^[\t\r]/;

function escapeCell(value: string | number): string {
  let text = String(value);
  if (FORMULA_PREFIX.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(reservations: Reservation[]): string {
  const rows = reservations.map(r => [
    r.id,
    r.chargerName,
    r.startTime,
    r.endTime,
    (new Date(r.endTime).getTime() - new Date(r.startTime).getTime()) / 3_600_000,
    r.driverName,
  ]);
  return [HEADER, ...rows].map(row => row.map(escapeCell).join(',')).join('\r\n');
}

export function downloadCsv(filename: string, content: string): void {
  // The BOM makes Excel read the file as UTF-8 (needed for Polish characters).
  const blob = new Blob(['﻿', content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
