import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../shared/toast/toast.service';
import { AvatarCircleComponent } from '../../shared/avatar-circle/avatar-circle.component';
import { IconComponent } from '../../shared/icon/icon.component';

@Component({
  selector: 'app-admin-profile',
  standalone: true,
  imports: [FormsModule, AvatarCircleComponent, IconComponent],
  templateUrl: './admin-profile.component.html',
  styleUrl: './admin-profile.component.scss'
})
export class AdminProfileComponent {
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly saving = signal(false);

  readonly email = this.authService.currentUser()?.email ?? '';
  readonly fullName = signal(this.authService.currentUser()?.full_name ?? '');
  readonly phone = signal(this.authService.currentUser()?.phone ?? '');

  save(): void {
    this.saving.set(true);

    this.authService
      .updateProfile({
        full_name: this.fullName().trim() || undefined,
        phone: this.phone().trim() || undefined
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
