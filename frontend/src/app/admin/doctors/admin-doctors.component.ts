import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AdminService } from '../../services/admin.service';
import { DoctorsService } from '../../services/doctors.service';
import { ToastService } from '../../shared/toast/toast.service';
import { Doctor, Specialty } from '../../models/models';

// day_of_week 0=Monday .. 6=Sunday (matches the backend's Python weekday() convention).
const DAY_LABELS = ['دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه', 'یکشنبه'];

@Component({
  selector: 'app-admin-doctors',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './admin-doctors.component.html',
  styleUrl: './admin-doctors.component.scss'
})
export class AdminDoctorsComponent {
  private readonly adminService = inject(AdminService);
  private readonly doctorsService = inject(DoctorsService);
  private readonly toastService = inject(ToastService);

  readonly dayLabels = DAY_LABELS;
  readonly dayIndexes = DAY_LABELS.map((_, i) => i);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly doctors = signal<Doctor[]>([]);
  readonly specialties = signal<Specialty[]>([]);

  readonly email = signal('');
  readonly password = signal('');
  readonly fullName = signal('');
  readonly phone = signal('');
  readonly specialtyId = signal<number | null>(null);
  readonly bio = signal('');
  readonly visitDurationMinutes = signal(30);
  readonly visitPrice = signal(0);

  readonly scheduleDoctorId = signal<number | null>(null);
  readonly scheduleDay = signal(0);
  readonly scheduleStart = signal('09:00');
  readonly scheduleEnd = signal('17:00');
  readonly savingSchedule = signal(false);

  constructor() {
    this.refreshDoctors();
    this.adminService.listSpecialties().subscribe((specialties) => {
      this.specialties.set(specialties);
      if (specialties.length && this.specialtyId() === null) {
        this.specialtyId.set(specialties[0].id);
      }
    });
  }

  createDoctor(): void {
    const specialtyId = this.specialtyId();
    if (!this.email().trim() || !this.password() || !this.fullName().trim() || !specialtyId) {
      return;
    }

    this.saving.set(true);
    this.adminService
      .createDoctor({
        email: this.email().trim(),
        password: this.password(),
        full_name: this.fullName().trim(),
        phone: this.phone().trim() || undefined,
        specialty_id: specialtyId,
        bio: this.bio().trim() || undefined,
        visit_duration_minutes: this.visitDurationMinutes(),
        visit_price: this.visitPrice()
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.email.set('');
          this.password.set('');
          this.fullName.set('');
          this.phone.set('');
          this.bio.set('');
          this.toastService.show('حساب پزشک ساخته شد.');
          this.refreshDoctors();
        },
        error: (err) => {
          this.saving.set(false);
          this.toastService.show(err?.error?.detail ?? 'ساخت پزشک با خطا مواجه شد.', 'error');
        }
      });
  }

  toggleScheduleForm(doctorId: number): void {
    this.scheduleDoctorId.set(this.scheduleDoctorId() === doctorId ? null : doctorId);
    this.scheduleDay.set(0);
    this.scheduleStart.set('09:00');
    this.scheduleEnd.set('17:00');
  }

  addSchedule(doctorId: number): void {
    this.savingSchedule.set(true);
    this.adminService
      .addSchedule(doctorId, {
        day_of_week: this.scheduleDay(),
        start_time: this.normalizeTime(this.scheduleStart()),
        end_time: this.normalizeTime(this.scheduleEnd())
      })
      .subscribe({
        next: () => {
          this.savingSchedule.set(false);
          this.scheduleDoctorId.set(null);
          this.toastService.show('برنامه کاری ثبت شد.');
        },
        error: (err) => {
          this.savingSchedule.set(false);
          this.toastService.show(err?.error?.detail ?? 'ثبت برنامه کاری با خطا مواجه شد.', 'error');
        }
      });
  }

  private refreshDoctors(): void {
    this.loading.set(true);
    this.doctorsService.listDoctors().subscribe({
      next: (doctors) => {
        this.doctors.set(doctors);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  private normalizeTime(value: string): string {
    return value.length === 5 ? `${value}:00` : value;
  }
}
