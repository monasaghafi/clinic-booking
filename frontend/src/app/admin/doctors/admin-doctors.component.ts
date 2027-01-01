import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AdminService } from '../../services/admin.service';
import { ToastService } from '../../shared/toast/toast.service';
import { Doctor, Schedule, Specialty } from '../../models/models';
import { FaDigitsPipe } from '../../shared/fa-format';
import { AvatarCircleComponent } from '../../shared/avatar-circle/avatar-circle.component';
import { PhotoPickerComponent } from '../../shared/photo-picker/photo-picker.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';
import { serviceIcon } from '../../shared/service-icon/service-icon.component';

// day_of_week 0=Monday .. 6=Sunday (matches the backend's Python weekday() convention).
const DAY_LABELS = ['دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه', 'یکشنبه'];

@Component({
  selector: 'app-admin-doctors',
  standalone: true,
  imports: [FaDigitsPipe, FormsModule, AvatarCircleComponent, PhotoPickerComponent, IconComponent, EmptyStateComponent],
  templateUrl: './admin-doctors.component.html',
  styleUrl: './admin-doctors.component.scss'
})
export class AdminDoctorsComponent {
  readonly icon = serviceIcon;
  private readonly adminService = inject(AdminService);
  private readonly toastService = inject(ToastService);

  readonly dayLabels = DAY_LABELS;
  readonly dayIndexes = DAY_LABELS.map((_, i) => i);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly showForm = signal(false);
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

  // Editing a doctor's clinical profile (admin can also reassign specialty,
  // unlike the doctor's own self-service PATCH /doctors/me).
  readonly editingDoctorId = signal<number | null>(null);
  readonly editSpecialtyId = signal<number | null>(null);
  readonly editBio = signal('');
  readonly editVisitDuration = signal(30);
  readonly editVisitPrice = signal(0);
  readonly savingDoctorEdit = signal(false);
  readonly togglingActiveId = signal<number | null>(null);

  // Schedule management panel per doctor.
  readonly scheduleDoctorId = signal<number | null>(null);
  readonly schedulesByDoctor = signal<Map<number, Schedule[]>>(new Map());
  readonly loadingSchedules = signal(false);
  readonly scheduleDay = signal(0);
  readonly scheduleStart = signal('09:00');
  readonly scheduleEnd = signal('17:00');
  readonly savingSchedule = signal(false);

  readonly editingScheduleId = signal<number | null>(null);
  readonly editScheduleDay = signal(0);
  readonly editScheduleStart = signal('09:00');
  readonly editScheduleEnd = signal('17:00');
  readonly savingScheduleEdit = signal(false);
  readonly deletingScheduleId = signal<number | null>(null);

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
          this.showForm.set(false);
          this.toastService.show('حساب پزشک ساخته شد.');
          this.refreshDoctors();
        },
        error: (err) => {
          this.saving.set(false);
          this.toastService.show(err?.error?.detail ?? 'ساخت پزشک با خطا مواجه شد.', 'error');
        }
      });
  }

  startEditDoctor(doctor: Doctor): void {
    this.editingDoctorId.set(doctor.id);
    this.editSpecialtyId.set(doctor.specialty.id);
    this.editBio.set(doctor.bio ?? '');
    this.editVisitDuration.set(doctor.visit_duration_minutes);
    this.editVisitPrice.set(doctor.visit_price);
  }

  cancelEditDoctor(): void {
    this.editingDoctorId.set(null);
  }

  /** Saved right away, separately from the other fields. */
  saveDoctorPhoto(doctorId: number, avatarUrl: string | null): void {
    this.adminService.updateDoctor(doctorId, { avatar_url: avatarUrl ?? '' }).subscribe({
      next: (updated) => {
        this.doctors.update((list) => list.map((d) => (d.id === updated.id ? updated : d)));
        this.toastService.show(avatarUrl ? 'عکس پزشک ذخیره شد.' : 'عکس پزشک حذف شد.');
      },
      error: () => this.toastService.show('ذخیره عکس انجام نشد.', 'error')
    });
  }

  saveDoctorEdit(doctorId: number): void {
    this.savingDoctorEdit.set(true);
    this.adminService
      .updateDoctor(doctorId, {
        specialty_id: this.editSpecialtyId() ?? undefined,
        bio: this.editBio().trim(),
        visit_duration_minutes: this.editVisitDuration(),
        visit_price: this.editVisitPrice()
      })
      .subscribe({
        next: () => {
          this.savingDoctorEdit.set(false);
          this.editingDoctorId.set(null);
          this.toastService.show('اطلاعات پزشک ذخیره شد.');
          this.refreshDoctors();
        },
        error: (err) => {
          this.savingDoctorEdit.set(false);
          this.toastService.show(err?.error?.detail ?? 'ذخیره اطلاعات پزشک با خطا مواجه شد.', 'error');
        }
      });
  }

  toggleActive(doctor: Doctor): void {
    this.togglingActiveId.set(doctor.id);
    this.adminService.updateDoctor(doctor.id, { is_active: !doctor.user.is_active }).subscribe({
      next: () => {
        this.togglingActiveId.set(null);
        this.toastService.show(doctor.user.is_active ? 'پزشک غیرفعال شد.' : 'پزشک فعال شد.');
        this.refreshDoctors();
      },
      error: (err) => {
        this.togglingActiveId.set(null);
        this.toastService.show(err?.error?.detail ?? 'تغییر وضعیت با خطا مواجه شد.', 'error');
      }
    });
  }

  toggleScheduleForm(doctorId: number): void {
    const opening = this.scheduleDoctorId() !== doctorId;
    this.scheduleDoctorId.set(opening ? doctorId : null);
    this.editingScheduleId.set(null);
    this.scheduleDay.set(0);
    this.scheduleStart.set('09:00');
    this.scheduleEnd.set('17:00');

    if (opening && !this.schedulesByDoctor().has(doctorId)) {
      this.loadingSchedules.set(true);
      this.adminService.listSchedules(doctorId).subscribe((schedules) => {
        const next = new Map(this.schedulesByDoctor());
        next.set(doctorId, schedules);
        this.schedulesByDoctor.set(next);
        this.loadingSchedules.set(false);
      });
    }
  }

  schedulesFor(doctorId: number): Schedule[] {
    return this.schedulesByDoctor().get(doctorId) ?? [];
  }

  private refreshSchedulesFor(doctorId: number): void {
    this.adminService.listSchedules(doctorId).subscribe((schedules) => {
      const next = new Map(this.schedulesByDoctor());
      next.set(doctorId, schedules);
      this.schedulesByDoctor.set(next);
    });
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
          this.toastService.show('برنامه کاری ثبت شد.');
          this.refreshSchedulesFor(doctorId);
        },
        error: (err) => {
          this.savingSchedule.set(false);
          this.toastService.show(err?.error?.detail ?? 'ثبت برنامه کاری با خطا مواجه شد.', 'error');
        }
      });
  }

  startEditSchedule(schedule: Schedule): void {
    this.editingScheduleId.set(schedule.id);
    this.editScheduleDay.set(schedule.day_of_week);
    this.editScheduleStart.set(schedule.start_time.slice(0, 5));
    this.editScheduleEnd.set(schedule.end_time.slice(0, 5));
  }

  cancelEditSchedule(): void {
    this.editingScheduleId.set(null);
  }

  saveScheduleEdit(doctorId: number, scheduleId: number): void {
    this.savingScheduleEdit.set(true);
    this.adminService
      .updateSchedule(doctorId, scheduleId, {
        day_of_week: this.editScheduleDay(),
        start_time: this.normalizeTime(this.editScheduleStart()),
        end_time: this.normalizeTime(this.editScheduleEnd())
      })
      .subscribe({
        next: () => {
          this.savingScheduleEdit.set(false);
          this.editingScheduleId.set(null);
          this.toastService.show('برنامه کاری ویرایش شد.');
          this.refreshSchedulesFor(doctorId);
        },
        error: (err) => {
          this.savingScheduleEdit.set(false);
          this.toastService.show(err?.error?.detail ?? 'ویرایش برنامه کاری با خطا مواجه شد.', 'error');
        }
      });
  }

  deleteSchedule(doctorId: number, scheduleId: number): void {
    this.deletingScheduleId.set(scheduleId);
    this.adminService.deleteSchedule(doctorId, scheduleId).subscribe({
      next: () => {
        this.deletingScheduleId.set(null);
        this.toastService.show('برنامه کاری حذف شد.');
        this.refreshSchedulesFor(doctorId);
      },
      error: (err) => {
        this.deletingScheduleId.set(null);
        this.toastService.show(err?.error?.detail ?? 'حذف برنامه کاری با خطا مواجه شد.', 'error');
      }
    });
  }

  private refreshDoctors(): void {
    this.loading.set(true);
    this.adminService.listDoctorsAdmin().subscribe({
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
