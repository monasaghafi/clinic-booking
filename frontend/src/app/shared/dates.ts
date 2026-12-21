import { DateChip } from './date-chip-strip/date-chip-strip.component';

/** 'YYYY-MM-DD' in local time (toISOString would shift late-evening dates to UTC). */
export function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * The next `count` days as date chips, labelled the way an Iranian patient
 * reads a calendar: Persian weekday and the day of the Persian (Jalali) month.
 */
export function upcomingDateChips(count: number, from = new Date()): DateChip[] {
  const weekday = new Intl.DateTimeFormat('fa-IR', { weekday: 'long' });
  const day = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric' });
  const month = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { month: 'long' });
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(from);
    date.setDate(from.getDate() + i);
    return { iso: toIsoDate(date), dow: i === 0 ? 'امروز' : weekday.format(date), day: day.format(date), month: month.format(date) };
  });
}
