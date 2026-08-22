import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../services/auth.service';
import { DoctorsService } from '../../services/doctors.service';
import { ToastService } from '../../shared/toast/toast.service';
import { AvatarCircleComponent } from '../../shared/avatar-circle/avatar-circle.component';
import { Doctor } from '../../models/models';

@Component({
  selector: 'app-doctor-profile',
  standalone: true,
  imports: [FormsModule, AvatarCircleComponent],
  templateUrl: './doctor-profile.component.html',
  styleUrl: './doctor-profile.component.scss'
})
export class DoctorProfileComponent {
  private readonly authService = inject(AuthService);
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
