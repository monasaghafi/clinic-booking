import { Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';

import { Appointment, AppointmentStatus } from '../../models/models';
import { AvatarCircleComponent } from '../avatar-circle/avatar-circle.component';
import { faDate, faNumber, parseLocal } from '../fa-format';

export interface ScheduleRow {
  key: number;
  name: string;
  detail?: string;
  photo?: string | null;
  appointments: Appointment[];
}

interface Tile {
  appointment: Appointment;
  time: string;
  who: string;
  status: AppointmentStatus;
  offset: number;
  width: number;
}

const minutesOf = (value: string) => {
  const date = parseLocal(value);
  return date.getHours() * 60 + date.getMinutes();
};

/**
 * Today's booked visits on the same time axis as the public day board: one
 * row per doctor, one tile per visit, coloured by what it still needs.
 * Cancelled visits free their time, so they are left out.
 */
@Component({
  selector: 'app-schedule-board',
  standalone: true,
  imports: [AvatarCircleComponent],
  templateUrl: './schedule-board.component.html',
  styleUrl: './schedule-board.component.scss'
})
export class ScheduleBoardComponent {
  readonly rows = input.required<ScheduleRow[]>();
  readonly picked = output<Appointment>();

  private readonly now = signal(new Date());
  private readonly nowMinutes = computed(() => this.now().getHours() * 60 + this.now().getMinutes());
  readonly nowLabel = computed(() => faDate(this.now(), 'time'));

  /** Whole hours around the day's visits, never shorter than six hours. */
  readonly axis = computed(() => {
    const visits = this.rows().flatMap((row) => this.active(row));
    const starts = visits.map((a) => minutesOf(a.scheduled_at));
    const ends = visits.map((a) => minutesOf(a.scheduled_at) + a.duration_minutes);
    const from = Math.floor(Math.min(9 * 60, ...starts) / 60) * 60;
    const to = Math.min(24 * 60, Math.max(from + 6 * 60, Math.ceil(Math.max(17 * 60, ...ends) / 60) * 60));
    const hours: { label: string; offset: number }[] = [];
    for (let m = from; m <= to; m += 60) {
      hours.push({ label: faNumber(m / 60), offset: ((m - from) / (to - from)) * 100 });
    }
    return { from, to, hours };
  });

  readonly board = computed(() => {
    const { from, to } = this.axis();
    const span = to - from;
    return this.rows().map((row) => ({
      ...row,
      tiles: this.active(row).map<Tile>((appointment) => ({
        appointment,
        time: faDate(appointment.scheduled_at, 'time'),
        who: appointment.patient.full_name,
        status: appointment.status,
        offset: ((minutesOf(appointment.scheduled_at) - from) / span) * 100,
        width: (appointment.duration_minutes / span) * 100
      }))
    }));
  });

  readonly nowOffset = computed(() => {
    const { from, to } = this.axis();
    const now = this.nowMinutes();
    return now < from || now > to ? null : ((now - from) / (to - from)) * 100;
  });

  constructor() {
    const timer = setInterval(() => this.now.set(new Date()), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  private active(row: ScheduleRow): Appointment[] {
    return row.appointments
      .filter((a) => a.status !== 'cancelled')
      .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  }
}
