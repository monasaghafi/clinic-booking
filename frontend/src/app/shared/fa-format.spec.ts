import { faDate, faNumber, parseLocal } from './fa-format';
import { bookingUrl } from './booking-url';

describe('Persian formatting', () => {
  it('formats numbers with Persian digits', () => {
    expect(faNumber(450000)).toBe(new Intl.NumberFormat('fa-IR').format(450000));
    expect(faNumber(null)).toBe('');
  });

  it('reads backend datetimes as local time', () => {
    const d = parseLocal('2026-12-21T10:40:00');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2026, 11, 21, 10, 40]);
  });

  it('shows dates in the Persian calendar', () => {
    expect(faDate('2026-12-21T10:40:00')).toContain('آذر');
    expect(faDate('2026-12-21T10:40:00', 'time')).toBe(
      new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(2026, 11, 21, 10, 40))
    );
  });
});

describe('bookingUrl', () => {
  it('carries the picked service, day and time', () => {
    expect(bookingUrl(7)).toBe('/patient/doctors/7');
    expect(bookingUrl(7, { date: '2026-12-21', slot: '2026-12-21T10:40:00' })).toBe(
      '/patient/doctors/7?date=2026-12-21&slot=2026-12-21T10%3A40%3A00'
    );
    expect(bookingUrl(7, { service: 3 })).toBe('/patient/doctors/7?service=3');
  });
});
