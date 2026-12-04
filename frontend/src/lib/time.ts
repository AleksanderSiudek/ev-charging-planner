import { SLOT_MINUTES, UK_TIME_ZONE } from '../constants';

export type Locale = 'en-GB' | 'pl-PL';

const WALL_CLOCK = new Intl.DateTimeFormat('en-GB', {
  timeZone: UK_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const pad = (value: number) => String(value).padStart(2, '0');

interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function wallClock(ms: number): WallClock {
  const values: Record<string, number> = {};
  for (const part of WALL_CLOCK.formatToParts(new Date(ms))) {
    if (part.type !== 'literal') values[part.type] = Number(part.value);
  }
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
  };
}

/** UK date ("2024-07-15") and minutes since UK midnight for an instant. */
export function ukParts(instant: string | number | Date): { date: string; minutes: number } {
  const wall = wallClock(new Date(instant).getTime());
  return {
    date: `${wall.year}-${pad(wall.month)}-${pad(wall.day)}`,
    minutes: wall.hour * 60 + wall.minute,
  };
}

function ukOffsetMinutes(ms: number): number {
  const wall = wallClock(ms);
  const wallAsUtc = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  return Math.round((wallAsUtc - Math.floor(ms / 1000) * 1000) / 60000);
}

/** Turns what a user typed in a datetime-local input ("2024-07-15T15:00", meant as UK time) into a UTC ISO instant. */
export function ukLocalToIso(local: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!match) throw new Error(`Invalid local date-time: ${local}`);
  const [year, month, day, hour, minute] = match.slice(1).map(Number);

  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const first = guess - ukOffsetMinutes(guess) * 60000;
  // Near a clock change the first guess can use the wrong offset; one correction pass settles it.
  const second = guess - ukOffsetMinutes(first) * 60000;
  return new Date(second).toISOString();
}

/** The inverse of {@link ukLocalToIso}: an instant as the value of a datetime-local input, in UK time. */
export function isoToUkLocalInput(instant: string | number | Date): string {
  const { date, minutes } = ukParts(instant);
  return `${date}T${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function ceilToSlot(ms: number, slotMinutes = SLOT_MINUTES): number {
  const slot = slotMinutes * 60000;
  return Math.ceil(ms / slot) * slot;
}

/** The next free half-hour slot from now, as a datetime-local value in UK time. */
export function defaultStartLocal(nowMs = Date.now()): string {
  return isoToUkLocalInput(ceilToSlot(nowMs));
}

const ZONE_NAME = new Intl.DateTimeFormat('en-GB', { timeZone: UK_TIME_ZONE, timeZoneName: 'short' });

/** "GMT" or "BST". Always taken from the English formatter: other locales print "GMT+1" for British Summer Time. */
function ukZoneName(date: Date): string {
  return ZONE_NAME.formatToParts(date).find(part => part.type === 'timeZoneName')?.value ?? 'UK';
}

export function formatUkDateTime(instant: string, locale: Locale): string {
  const date = new Date(instant);
  const text = date.toLocaleString(locale, {
    weekday: 'short', day: 'numeric', month: 'short',
    hour: '2-digit', minute: '2-digit',
    timeZone: UK_TIME_ZONE,
  });
  return `${text} ${ukZoneName(date)}`;
}

export function formatUkTime(instant: string, locale: Locale): string {
  return new Date(instant).toLocaleTimeString(locale, {
    hour: '2-digit', minute: '2-digit', timeZone: UK_TIME_ZONE,
  });
}

/** A calendar day ("2024-07-15") formatted without any time-zone shifting. */
export function formatDay(day: string, locale: Locale, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(locale, { ...options, timeZone: 'UTC' });
}

export function todayInUk(nowMs = Date.now()): string {
  return ukParts(nowMs).date;
}
