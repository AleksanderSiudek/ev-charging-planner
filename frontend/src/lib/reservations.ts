import type { Reservation } from '../types';

/** Without logins, "mine" means the reservation was made under the driver name saved in this browser. */
export function isMine(reservation: Reservation, driverName: string): boolean {
  const name = driverName.trim().toLowerCase();
  return name !== '' && reservation.driverName.trim().toLowerCase() === name;
}
