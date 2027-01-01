import { Pipe, PipeTransform } from '@angular/core';

/**
 * Persian number and date formatting used across the app, so prices,
 * counts, dates and times all read the same way: Persian digits, Persian
 * (Jalali) calendar, Tehran-style 24-hour times.
 */
const numberFormat = new Intl.NumberFormat('fa-IR');
const dateFormat = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: 'long', day: 'numeric' });
const shortDateFormat = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { month: 'long', day: 'numeric' });
const weekdayDateFormat = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long', month: 'long', day: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit', hour12: false });

export type FaDateStyle = 'date' | 'short' | 'weekday' | 'time' | 'datetime';

/** Parses the backend's naive ISO strings as local time. */
export function parseLocal(value: string | Date): Date {
  if (value instanceof Date) return value;
  const [d, t = '00:00'] = value.replace('Z', '').split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [h, mi] = t.split(':').map(Number);
  return new Date(y, (m || 1) - 1, day || 1, h || 0, mi || 0);
}

export function faNumber(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? numberFormat.format(n) : String(value);
}

export function faDate(value: string | Date | null | undefined, style: FaDateStyle = 'date'): string {
  if (!value) return '';
  const date = parseLocal(value);
  if (Number.isNaN(date.getTime())) return '';
  switch (style) {
    case 'short':
      return shortDateFormat.format(date);
    case 'weekday':
      return weekdayDateFormat.format(date);
    case 'time':
      return timeFormat.format(date);
    case 'datetime':
      return `${weekdayDateFormat.format(date)}، ساعت ${timeFormat.format(date)}`;
    default:
      return dateFormat.format(date);
  }
}

@Pipe({ name: 'faNum', standalone: true })
export class FaNumberPipe implements PipeTransform {
  transform(value: number | string | null | undefined): string {
    return faNumber(value);
  }
}

@Pipe({ name: 'faDate', standalone: true })
export class FaDatePipe implements PipeTransform {
  transform(value: string | Date | null | undefined, style: FaDateStyle = 'date'): string {
    return faDate(value, style);
  }
}

/** "امروز ساعت ۹:۳۰" / "فردا ساعت ۱۰:۰۰" / "دوشنبه ۸ دی، ساعت ۹:۰۰" */
export function faRelativeSlot(value: string | Date): string {
  const date = parseLocal(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  const diff = Math.round((day.getTime() - today.getTime()) / 86400000);
  const time = timeFormat.format(date);
  if (diff === 0) return `امروز ساعت ${time}`;
  if (diff === 1) return `فردا ساعت ${time}`;
  return `${weekdayDateFormat.format(date)}، ساعت ${time}`;
}

@Pipe({ name: 'faSlot', standalone: true })
export class FaSlotPipe implements PipeTransform {
  transform(value: string | Date | null | undefined): string {
    return value ? faRelativeSlot(value) : '';
  }
}

/** Swaps digits only, for text that is not a plain number: "09:00" -> "۰۹:۰۰". */
@Pipe({ name: 'faDigits', standalone: true })
export class FaDigitsPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return (value ?? '').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);
  }
}
