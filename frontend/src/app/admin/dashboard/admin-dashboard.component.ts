import { FaDatePipe, FaNumberPipe } from '../../shared/fa-format';
import { IconComponent, IconName } from '../../shared/icon/icon.component';
import { Component, computed, inject, signal } from '@angular/core';

import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';

import { AdminService } from '../../services/admin.service';
import { AdminStats, Appointment, Doctor } from '../../models/models';
import { ScheduleBoardComponent, ScheduleRow } from '../../shared/schedule-board/schedule-board.component';
import { VisitTypeTagComponent } from '../../shared/visit-type/visit-type-tag.component';
import { toIsoDate } from '../../shared/dates';
import { WallLightComponent } from '../../shared/wall-light/wall-light.component';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';

interface StatCard {
  label: string;
  value: number;
  icon: IconName;
  tone: string;
  link?: string;
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [RouterLink, FaNumberPipe, FaDatePipe, IconComponent, ScheduleBoardComponent, VisitTypeTagComponent, WallLightComponent, EmptyStateComponent],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.scss'
})
export class AdminDashboardComponent {
  private readonly adminService = inject(AdminService);

  readonly today = new Date();
  readonly loading = signal(true);
  readonly stats = signal<AdminStats | null>(null);

  readonly cards = signal<StatCard[]>([]);

  private readonly router = inject(Router);
  private readonly doctors = signal<Doctor[]>([]);
  private readonly appointments = signal<Appointment[] | null>(null);

  /** Today's visits, one row per active doctor; null until they have loaded. */
  readonly rows = computed<ScheduleRow[] | null>(() => {
    const appointments = this.appointments();
    if (!appointments) return null;
    const day = toIsoDate(this.today);
    return this.doctors()
      .filter((d) => d.user.is_active)
      .map((d) => ({
        key: d.id,
        name: d.user.full_name,
        detail: d.specialty.name,
        photo: d.user.avatar_url,
        appointments: appointments.filter((a) => a.doctor_id === d.id && a.scheduled_at.startsWith(day))
      }));
  });

  readonly waiting = computed(() =>
    (this.appointments() ?? [])
      .filter((a) => a.status === 'pending')
      .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
      .slice(0, 5)
  );

  doctorName(appointment: Appointment): string {
    return this.doctors().find((d) => d.id === appointment.doctor_id)?.user.full_name ?? '';
  }

  openAppointments(): void {
    this.router.navigate(['/admin', 'appointments']);
  }

  constructor() {
    forkJoin({
      doctors: this.adminService.listDoctorsAdmin().pipe(catchError(() => of([] as Doctor[]))),
      appointments: this.adminService.listAllAppointments().pipe(catchError(() => of([] as Appointment[])))
    }).subscribe(({ doctors, appointments }) => {
      this.doctors.set(doctors);
      this.appointments.set(appointments);
    });

    this.adminService.getStats().subscribe((stats) => {
      this.stats.set(stats);
      this.cards.set([
        { label: 'نوبت‌های امروز', value: stats.appointments_today, icon: 'today', tone: 'lapis', link: '/admin/appointments' },
        { label: 'در انتظار تایید', value: stats.pending_appointments, icon: 'hourglass', tone: 'saffron', link: '/admin/appointments' },
        { label: 'تایید شده', value: stats.confirmed_appointments, icon: 'success', tone: 'pesteh', link: '/admin/appointments' },
        { label: 'کل بیماران', value: stats.total_patients, icon: 'users', tone: 'rose' },
        { label: 'کل پزشکان', value: stats.total_doctors, icon: 'doctors', tone: 'violet', link: '/admin/doctors' },
        { label: 'تخصص‌ها', value: stats.total_specialties, icon: 'tag', tone: 'firuzeh', link: '/admin/specialties' }
      ]);
      this.loading.set(false);
    });
  }
}
