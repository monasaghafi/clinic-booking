import { FaDatePipe, FaNumberPipe } from '../../shared/fa-format';
import { IconComponent, IconName } from '../../shared/icon/icon.component';
import { Component, inject, signal } from '@angular/core';

import { RouterLink } from '@angular/router';

import { AdminService } from '../../services/admin.service';
import { AdminStats } from '../../models/models';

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
  imports: [RouterLink, FaNumberPipe, FaDatePipe, IconComponent],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.scss'
})
export class AdminDashboardComponent {
  private readonly adminService = inject(AdminService);

  readonly today = new Date();
  readonly loading = signal(true);
  readonly stats = signal<AdminStats | null>(null);

  readonly cards = signal<StatCard[]>([]);

  constructor() {
    this.adminService.getStats().subscribe((stats) => {
      this.stats.set(stats);
      this.cards.set([
        { label: 'نوبت‌های امروز', value: stats.appointments_today, icon: 'today', tone: 'blue', link: '/admin/appointments' },
        { label: 'در انتظار تایید', value: stats.pending_appointments, icon: 'clock', tone: 'amber', link: '/admin/appointments' },
        { label: 'تایید شده', value: stats.confirmed_appointments, icon: 'check', tone: 'green', link: '/admin/appointments' },
        { label: 'کل بیماران', value: stats.total_patients, icon: 'users', tone: 'rose' },
        { label: 'کل پزشکان', value: stats.total_doctors, icon: 'doctors', tone: 'violet', link: '/admin/doctors' },
        { label: 'تخصص‌ها', value: stats.total_specialties, icon: 'tag', tone: 'teal', link: '/admin/specialties' }
      ]);
      this.loading.set(false);
    });
  }
}
