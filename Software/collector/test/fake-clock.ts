import type { Clock } from '../src/application/ports.ts';

/** Reloj de pruebas: esperar solo adelanta la hora. */
export function createFakeClock(): Clock {
  let time = Date.parse('2027-01-01T12:00:00Z');
  return {
    now: () => new Date(time),
    async sleep(ms) {
      time += ms;
    },
  };
}
