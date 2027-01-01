import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';

import { AuthService } from '../../services/auth.service';
import { FaDatePipe } from '../../shared/fa-format';
import { pickedTimeFrom } from '../picked-time';
import { ClinicSettingsService } from '../../services/clinic-settings.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { WallLightComponent } from '../../shared/wall-light/wall-light.component';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink, FaDatePipe, IconComponent, WallLightComponent],
  templateUrl: './register.component.html',
  styleUrl: './register.component.scss'
})
export class RegisterComponent {
  private readonly authService = inject(AuthService);
  readonly clinic = inject(ClinicSettingsService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly fullName = signal('');
  readonly pickedTime = signal(pickedTimeFrom(this.route));
  readonly email = signal('');
  readonly password = signal('');
  readonly showPassword = signal(false);
  readonly phone = signal('');
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

  submit(): void {
    if (!this.fullName().trim() || !this.email().trim() || !this.password()) {
      return;
    }

    this.submitting.set(true);
    this.error.set(null);

    // Registration only creates the account — chain a real login afterwards
    // so the new patient lands signed in, instead of back at the login form.
    this.authService
      .register({
        full_name: this.fullName().trim(),
        email: this.email().trim(),
        password: this.password(),
        phone: this.phone().trim() || undefined
      })
      .pipe(
        switchMap(() => this.authService.login(this.email().trim(), this.password())),
        switchMap(() => this.authService.fetchCurrentUser())
      )
      .subscribe({
        next: () => {
          this.submitting.set(false);
          // Back to the time picked before signing up, if there was one.
          const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
          if (returnUrl?.startsWith('/')) {
            this.router.navigateByUrl(returnUrl);
          } else {
            this.router.navigate(['/patient', 'doctors']);
          }
        },
        error: (err) => {
          this.submitting.set(false);
          this.error.set(err?.error?.detail ?? 'ثبت‌نام با خطا مواجه شد.');
        }
      });
  }
}
