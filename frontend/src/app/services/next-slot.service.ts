import { Injectable, inject } from '@angular/core';
import { Observable, catchError, defer, of, shareReplay } from 'rxjs';

import { AvailableSlot } from '../models/models';
import { DoctorsService } from './doctors.service';
import { toIsoDate } from '../shared/dates';

const DAYS_TO_SEARCH = 7;

/**
 * The earliest free time of a doctor in the coming week, read from the
 * real availability endpoint (one day at a time, stopping at the first
 * day with a free slot). Cached per doctor for the page's lifetime.
 */
@Injectable({ providedIn: 'root' })
export class NextSlotService {
  private readonly doctors = inject(DoctorsService);
  private readonly cache = new Map<number, Observable<AvailableSlot | null>>();

  next(doctorId: number): Observable<AvailableSlot | null> {
    let cached = this.cache.get(doctorId);
    if (!cached) {
      cached = defer(() => this.search(doctorId, 0)).pipe(
        catchError(() => of(null)),
        shareReplay(1)
      );
      this.cache.set(doctorId, cached);
    }
    return cached;
  }

  private search(doctorId: number, offset: number): Observable<AvailableSlot | null> {
    if (offset >= DAYS_TO_SEARCH) return of(null);
    const day = new Date();
    day.setDate(day.getDate() + offset);
    return new Observable<AvailableSlot | null>((subscriber) => {
      const sub = this.doctors.getAvailability(doctorId, toIsoDate(day)).subscribe({
        next: (slots) => {
          const now = Date.now();
          const free = slots.find((slot) => new Date(slot.start).getTime() > now);
          if (free) {
            subscriber.next(free);
            subscriber.complete();
          } else {
            this.search(doctorId, offset + 1).subscribe(subscriber);
          }
        },
        error: (err) => subscriber.error(err)
      });
      return () => sub.unsubscribe();
    });
  }
}
