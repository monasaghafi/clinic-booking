import { IconComponent, IconName } from '../../shared/icon/icon.component';
import { Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';

import { AdminService } from '../../services/admin.service';
import { AdminStats } from '../../models/models';

interface StatCard {
  label: string;
  value: number;
  icon: IconName;
  tone: string;
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [IconComponent, DecimalPipe, RouterLink],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.scss'
})
export class AdminDashboardComponent {
  private readonly adminService = inject(AdminService);

  readonly loading = signal(true);
  readonly stats = signal<AdminStats | null>(null);

  readonly cards = signal<StatCard[]>([]);

  constructor() {
    this.adminService.getStats().subscribe((stats) => {
      this.stats.set(stats);
      this.cards.set([
        { label: 'نوبت‌های امروز', value: stats.appointments_today, icon: 'today', tone: 'teal' },
        { label: 'در انتظار تایید', value: stats.pending_appointments, icon: 'clock', tone: 'amber' },
        { label: 'تایید شده', value: stats.confirmed_appointments, icon: 'appointments', tone: 'green' },
        { label: 'کل بیماران', value: stats.total_patients, icon: 'profile', tone: 'blue' },
        { label: 'کل پزشکان', value: stats.total_doctors, icon: 'doctors', tone: 'violet' },
        { label: 'تخصص‌ها', value: stats.total_specialties, icon: 'tag', tone: 'slate' }
      ]);
      this.loading.set(false);
    });
  }
}
