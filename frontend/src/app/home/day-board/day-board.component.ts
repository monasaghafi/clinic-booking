import { Component, DestroyRef, PLATFORM_ID, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription, catchError, forkJoin, of } from 'rxjs';

import { AvailableSlot, Doctor } from '../../models/models';
import { DoctorsService } from '../../services/doctors.service';
import { AvatarCircleComponent } from '../../shared/avatar-circle/avatar-circle.component';
import { upcomingDateChips } from '../../shared/dates';
import { FaNumberPipe, faDate, faNumber, parseLocal } from '../../shared/fa-format';
import { doctorPath } from '../../seo/slug';
import { IconComponent } from '../../shared/icon/icon.component';

const DAYS = 7;
/** Below this many free times across the clinic, the board opens on the next day instead. */
const THIN_DAY = 3;

interface BoardSlot {
  start: string;
  label: string;
  /** Position on the day's time axis, as percentages measured from the start (right) edge. */
  offset: number;
  width: number;
}

interface BoardRow {
  doctor: Doctor;
  slots: BoardSlot[];
}

/**
 * The home page's hero: one day of the clinic on a single board. Each row is
 * a doctor, laid on a shared time axis; every free time from the real
 * availability endpoint is a tile that books that exact time.
 */
@Component({
  selector: 'app-day-board',
  standalone: true,
  imports: [AvatarCircleComponent, FaNumberPipe, RouterLink, IconComponent],
  templateUrl: './day-board.component.html',
  styleUrl: './day-board.component.scss'
})
export class DayBoardComponent {
  private readonly doctorsService = inject(DoctorsService);

  readonly doctors = input.required<Doctor[]>();
  readonly book = output<{ doctorId: number; date: string; slot: string }>();

  readonly dates = upcomingDateChips(DAYS);
  readonly date = signal(this.dates[0].iso);
  readonly loading = signal(true);
  private readonly slotsByDoctor = signal<Map<number, AvailableSlot[]>>(new Map());
  /** Ticks once a minute so the "now" line and past times stay honest. */
  private readonly now = signal(Date.now());
  readonly doctorPath = doctorPath;
  private userPickedDate = false;
  private request?: Subscription;

  readonly isToday = computed(() => this.date() === this.dates[0].iso);
  readonly dayTitle = computed(() => (this.isToday() ? 'امروز' : faDate(this.date() + 'T00:00', 'weekday')));

  /** The day's axis: whole hours around the earliest and latest free time. */
  readonly axis = computed(() => {
    let first = 24 * 60;
    let last = 0;
    for (const slots of this.slotsByDoctor().values()) {
      for (const slot of slots) {
        first = Math.min(first, minutesOf(slot.start));
        last = Math.max(last, minutesOf(slot.end));
      }
    }
    if (first >= last) {
      first = 8 * 60;
      last = 20 * 60;
    }
    const from = Math.floor(first / 60) * 60;
    const to = Math.ceil(last / 60) * 60;
    const hours: { label: string; offset: number }[] = [];
    for (let m = from; m <= to; m += 60) {
      hours.push({ label: faNumber(m / 60), offset: ((m - from) / (to - from)) * 100 });
    }
    return { from, to, hours };
  });

  readonly rows = computed<BoardRow[]>(() => {
    const { from, to } = this.axis();
    const span = to - from;
    const now = this.now();
    return this.doctors().map((doctor) => ({
      doctor,
      slots: (this.slotsByDoctor().get(doctor.id) ?? [])
        .filter((slot) => parseLocal(slot.start).getTime() > now)
        .map((slot) => {
          const start = minutesOf(slot.start);
          const end = minutesOf(slot.end);
          return {
            start: slot.start,
            label: faDate(slot.start, 'time'),
            offset: ((start - from) / span) * 100,
            width: ((end - start) / span) * 100
          };
        })
    }));
  });

  readonly freeCount = computed(() => this.rows().reduce((sum, row) => sum + row.slots.length, 0));

  /** Where "now" falls on today's axis, or null when it is off the board. */
  readonly nowOffset = computed(() => {
    if (!this.isToday()) return null;
    const { from, to } = this.axis();
    const date = new Date(this.now());
    const minutes = date.getHours() * 60 + date.getMinutes();
    if (minutes < from || minutes > to) return null;
    return ((minutes - from) / (to - from)) * 100;
  });

  readonly nowLabel = computed(() => faDate(new Date(this.now()), 'time'));

  constructor() {
    effect(() => {
      const doctors = this.doctors();
      const date = this.date();
      untracked(() => this.load(doctors, date));
    });

    // Only in the browser: a running interval would keep a server render from ever finishing.
    const timer = isPlatformBrowser(inject(PLATFORM_ID)) ? setInterval(() => this.now.set(Date.now()), 60_000) : null;
    inject(DestroyRef).onDestroy(() => {
      if (timer) clearInterval(timer);
      this.request?.unsubscribe();
    });
  }

  pickDate(iso: string): void {
    this.userPickedDate = true;
    this.date.set(iso);
  }

  slotLabel(row: BoardRow, slot: BoardSlot): string {
    return `رزرو ${row.doctor.user.full_name}، ${this.dayTitle()} ساعت ${slot.label}`;
  }

  private load(doctors: Doctor[], date: string): void {
    this.request?.unsubscribe();
    if (!doctors.length) {
      this.slotsByDoctor.set(new Map());
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    this.request = forkJoin(
      doctors.map((doctor) =>
        this.doctorsService.getAvailability(doctor.id, date).pipe(catchError(() => of([] as AvailableSlot[])))
      )
    ).subscribe((lists) => {
      const map = new Map<number, AvailableSlot[]>();
      doctors.forEach((doctor, i) => map.set(doctor.id, lists[i]));
      const now = Date.now();
      const free = lists.flat().filter((slot) => parseLocal(slot.start).getTime() > now).length;
      const index = this.dates.findIndex((d) => d.iso === date);
      if (!this.userPickedDate && free < THIN_DAY && index >= 0 && index < this.dates.length - 1) {
        this.date.set(this.dates[index + 1].iso);
        return;
      }
      this.slotsByDoctor.set(map);
      this.loading.set(false);
    });
  }
}

function minutesOf(value: string): number {
  const date = parseLocal(value);
  return date.getHours() * 60 + date.getMinutes();
}
