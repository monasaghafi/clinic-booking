import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AdminService } from '../../services/admin.service';
import { ToastService } from '../../shared/toast/toast.service';
import { Specialty } from '../../models/models';

@Component({
  selector: 'app-admin-specialties',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './admin-specialties.component.html',
  styleUrl: './admin-specialties.component.scss'
})
export class AdminSpecialtiesComponent {
  private readonly adminService = inject(AdminService);
  private readonly toastService = inject(ToastService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly specialties = signal<Specialty[]>([]);

  readonly name = signal('');
  readonly description = signal('');

  constructor() {
    this.refresh();
  }

  create(): void {
    if (!this.name().trim()) {
      return;
    }

    this.saving.set(true);
    this.adminService
      .createSpecialty({ name: this.name().trim(), description: this.description().trim() || undefined })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.name.set('');
          this.description.set('');
          this.toastService.show('تخصص جدید ثبت شد.');
          this.refresh();
        },
        error: (err) => {
          this.saving.set(false);
          this.toastService.show(err?.error?.detail ?? 'ثبت تخصص با خطا مواجه شد.', 'error');
        }
      });
  }

  private refresh(): void {
    this.loading.set(true);
    this.adminService.listSpecialties().subscribe({
      next: (specialties) => {
        this.specialties.set(specialties);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }
}
