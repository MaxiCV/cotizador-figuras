const clp = new Intl.NumberFormat('es-CL', {
  style: 'currency',
  currency: 'CLP',
  maximumFractionDigits: 0,
});

const TIME_ZONE = 'America/Santiago';

const dateTime = new Intl.DateTimeFormat('es-CL', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const shortDate = new Intl.DateTimeFormat('es-CL', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
});

const fullDate = new Intl.DateTimeFormat('es-CL', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

/** Formato chileno: $149.990 */
export function formatCLP(value: number): string {
  return clp.format(value);
}

/** Fecha y hora en America/Santiago, p. ej. 03-11-2026, 09:12 */
export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

/** Día calendario en America/Santiago, p. ej. 03-11-2026. Dos momentos son del mismo día si coincide. */
export function calendarDay(iso: string): string {
  return fullDate.format(new Date(iso));
}

/** Día y mes en America/Santiago, p. ej. 3/11 */
export function formatShortDate(iso: string): string {
  return shortDate.format(new Date(iso));
}
