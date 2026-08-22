import { Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';

import { AdminService } from '../../services/admin.service';
import { AdminStats } from '../../models/models';

interface StatCard {
  label: string;
  value: number;
  suffix?: string;
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [DecimalPipe, RouterLink],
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
        { label: 'کل بیماران', value: stats.total_patients },
        { label: 'کل پزشکان', value: stats.total_doctors },
        { label: 'تخصص‌ها', value: stats.total_specialties },
        { label: 'نوبت‌های امروز', value: stats.appointments_today },
        { label: 'در انتظار تایید', value: stats.pending_appointments },
        { label: 'تایید شده', value: stats.confirmed_appointments }
      ]);
      this.loading.set(false);
    });
  }
}
