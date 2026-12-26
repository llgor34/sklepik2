import { Pipe, PipeTransform } from '@angular/core';

// Angular's DatePipe accepts only offsets as a time zone and silently falls back to the
// browser's zone for names such as Europe/Warsaw, so Intl does the conversion here.
const WARSAW_FORMAT = new Intl.DateTimeFormat('pl-PL', {
  timeZone: 'Europe/Warsaw',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Formats an instant as `13.12.2026 14:05` in Europe/Warsaw; empty text if there is none. */
export function formatDateTime(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const parts = new Map(WARSAW_FORMAT.formatToParts(date).map((part) => [part.type, part.value]));
  const day = `${parts.get('day')}.${parts.get('month')}.${parts.get('year')}`;
  return `${day} ${parts.get('hour')}:${parts.get('minute')}`;
}

@Pipe({ name: 'appDateTime' })
export class DateTimePipe implements PipeTransform {
  readonly transform = formatDateTime;
}
