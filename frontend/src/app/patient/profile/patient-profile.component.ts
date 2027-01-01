import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../shared/toast/toast.service';
import { AvatarCircleComponent } from '../../shared/avatar-circle/avatar-circle.component';
import { Gender } from '../../models/models';
import { IconComponent } from '../../shared/icon/icon.component';

@Component({
  selector: 'app-patient-profile',
  standalone: true,
  imports: [FormsModule, AvatarCircleComponent, IconComponent],
  templateUrl: './patient-profile.component.html',
  styleUrl: './patient-profile.component.scss'
})
export class PatientProfileComponent {
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly saving = signal(false);

  readonly fullName = signal(this.authService.currentUser()?.full_name ?? '');
  readonly phone = signal(this.authService.currentUser()?.phone ?? '');
  readonly dateOfBirth = signal(this.authService.currentUser()?.date_of_birth ?? '');
  readonly gender = signal<Gender | ''>(this.authService.currentUser()?.gender ?? '');
  readonly nationalId = signal(this.authService.currentUser()?.national_id ?? '');
  readonly address = signal(this.authService.currentUser()?.address ?? '');

  save(): void {
    this.saving.set(true);
    this.authService
      .updateProfile({
        full_name: this.fullName() || undefined,
        phone: this.phone() || undefined,
        date_of_birth: this.dateOfBirth() || undefined,
        gender: this.gender() || undefined,
        national_id: this.nationalId() || undefined,
        address: this.address() || undefined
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
  }
}
