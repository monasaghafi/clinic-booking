import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../services/auth.service';
import { DoctorsService } from '../../services/doctors.service';
import { ToastService } from '../../shared/toast/toast.service';
import { FaDigitsPipe } from '../../shared/fa-format';
import { AvatarCircleComponent } from '../../shared/avatar-circle/avatar-circle.component';
import { Doctor, Schedule } from '../../models/models';
import { PhotoPickerComponent } from '../../shared/photo-picker/photo-picker.component';
import { IconComponent } from '../../shared/icon/icon.component';

// day_of_week 0=Monday .. 6=Sunday (matches the backend's Python weekday() convention).
const DAY_LABELS = ['دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه', 'یکشنبه'];

@Component({
  selector: 'app-doctor-profile',
  standalone: true,
  imports: [FaDigitsPipe, FormsModule, AvatarCircleComponent, PhotoPickerComponent, IconComponent],
  templateUrl: './doctor-profile.component.html',
  styleUrl: './doctor-profile.component.scss'
})
export class DoctorProfileComponent {
  readonly authService = inject(AuthService);
  private readonly doctorsService = inject(DoctorsService);
  private readonly toastService = inject(ToastService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly doctor = signal<Doctor | null>(null);

  readonly fullName = signal(this.authService.currentUser()?.full_name ?? '');
  readonly phone = signal(this.authService.currentUser()?.phone ?? '');
  readonly bio = signal('');
  readonly visitDurationMinutes = signal(30);
  readonly visitPrice = signal(0);

  readonly dayLabels = DAY_LABELS;
  readonly dayIndexes = DAY_LABELS.map((_, i) => i);

  readonly schedules = signal<Schedule[]>([]);
  readonly loadingSchedules = signal(true);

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
    this.doctorsService.listDoctors().subscribe((doctors) => {
      const own = doctors.find((d) => d.user.id === this.authService.currentUser()?.id) ?? null;
      this.doctor.set(own);
      if (own) {
        this.bio.set(own.bio ?? '');
        this.visitDurationMinutes.set(own.visit_duration_minutes);
        this.visitPrice.set(own.visit_price);
      }
      this.loading.set(false);
    });
    this.refreshSchedules();
  }

  private refreshSchedules(): void {
    this.loadingSchedules.set(true);
    this.doctorsService.listMySchedules().subscribe((schedules) => {
      this.schedules.set(schedules);
      this.loadingSchedules.set(false);
    });
  }

  addSchedule(): void {
    this.savingSchedule.set(true);
    this.doctorsService
      .addMySchedule({
        day_of_week: this.scheduleDay(),
        start_time: this.normalizeTime(this.scheduleStart()),
        end_time: this.normalizeTime(this.scheduleEnd())
      })
      .subscribe({
        next: () => {
          this.savingSchedule.set(false);
          this.toastService.show('برنامه کاری ثبت شد.');
          this.refreshSchedules();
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

  saveScheduleEdit(scheduleId: number): void {
    this.savingScheduleEdit.set(true);
    this.doctorsService
      .updateMySchedule(scheduleId, {
        day_of_week: this.editScheduleDay(),
        start_time: this.normalizeTime(this.editScheduleStart()),
        end_time: this.normalizeTime(this.editScheduleEnd())
      })
      .subscribe({
        next: () => {
          this.savingScheduleEdit.set(false);
          this.editingScheduleId.set(null);
          this.toastService.show('برنامه کاری ویرایش شد.');
          this.refreshSchedules();
        },
        error: (err) => {
          this.savingScheduleEdit.set(false);
          this.toastService.show(err?.error?.detail ?? 'ویرایش برنامه کاری با خطا مواجه شد.', 'error');
        }
      });
  }

  deleteSchedule(scheduleId: number): void {
    this.deletingScheduleId.set(scheduleId);
    this.doctorsService.deleteMySchedule(scheduleId).subscribe({
      next: () => {
        this.deletingScheduleId.set(null);
        this.toastService.show('برنامه کاری حذف شد.');
        this.refreshSchedules();
      },
      error: (err) => {
        this.deletingScheduleId.set(null);
        this.toastService.show(err?.error?.detail ?? 'حذف برنامه کاری با خطا مواجه شد.', 'error');
      }
    });
  }

  private normalizeTime(value: string): string {
    return value.length === 5 ? `${value}:00` : value;
  }

  /** The photo is saved on its own, right after it is picked. */
  savePhoto(avatarUrl: string | null): void {
    this.authService.updateProfile({ avatar_url: avatarUrl ?? '' }).subscribe({
      next: () => this.toastService.show(avatarUrl ? 'عکس پروفایل ذخیره شد.' : 'عکس حذف شد.'),
      error: () => this.toastService.show('ذخیره عکس انجام نشد.', 'error')
    });
  }

  save(): void {
    this.saving.set(true);

    this.authService
      .updateProfile({
        full_name: this.fullName() || undefined,
        phone: this.phone() || undefined
      })
      .subscribe({
        next: () => {
          this.doctorsService
            .updateMyProfile({
              bio: this.bio(),
              visit_duration_minutes: this.visitDurationMinutes(),
              visit_price: this.visitPrice()
            })
            .subscribe({
              next: () => {
                this.saving.set(false);
                this.toastService.show('پروفایل با موفقیت ذخیره شد.');
              },
              error: () => {
                this.saving.set(false);
                this.toastService.show('ذخیره پروفایل با خطا مواجه شد.', 'error');
              }
            });
        },
        error: () => {
          this.saving.set(false);
          this.toastService.show('ذخیره پروفایل با خطا مواجه شد.', 'error');
        }
      });
  }
}
