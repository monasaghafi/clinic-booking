import { environment } from '../../../environments/environment';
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

const HOME_BY_ROLE: Record<string, string[]> = {
  patient: ['/patient', 'doctors'],
  doctor: ['/doctor', 'today'],
  admin: ['/admin', 'dashboard']
};

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink, FaDatePipe, IconComponent, WallLightComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  readonly clinic = inject(ClinicSettingsService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly pickedTime = signal(pickedTimeFrom(this.route));
  readonly email = signal('');
  readonly password = signal('');
  readonly showPassword = signal(false);
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

  // Only shown in the demo build, which has these sample accounts built in.
  readonly demo = environment.demo;
  readonly demoAccounts = [
    { role: 'بیمار', icon: 'user' as const, email: 'patient@clinic.example', password: 'demo12345' },
    { role: 'پزشک', icon: 'doctors' as const, email: 'dr.ahmadi@clinic.example', password: 'demo12345' },
    { role: 'ادمین', icon: 'settings' as const, email: 'admin@clinic.example', password: 'admin12345' }
  ];

  useDemoAccount(account: { email: string; password: string }): void {
    this.email.set(account.email);
    this.password.set(account.password);
    this.submit();
  }

  constructor() {
    const user = this.authService.currentUser();
    if (user) {
      this.router.navigate(HOME_BY_ROLE[user.role] ?? ['/login']);
    }
  }

  submit(): void {
    if (!this.email() || !this.password()) {
      return;
    }

    this.submitting.set(true);
    this.error.set(null);

    // login() already refreshes the current-user signal internally, but that call is
    // fire-and-forget — chain our own fetchCurrentUser() so we know the role is loaded
    // before navigating instead of racing it.
    this.authService
      .login(this.email(), this.password())
      .pipe(switchMap(() => this.authService.fetchCurrentUser()))
      .subscribe({
        next: (user) => {
          this.submitting.set(false);
          const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
          if (returnUrl?.startsWith('/')) {
            this.router.navigateByUrl(returnUrl);
          } else {
            this.router.navigate(HOME_BY_ROLE[user.role] ?? ['/login']);
          }
        },
        error: () => {
          this.submitting.set(false);
          this.error.set('ایمیل یا رمز عبور اشتباه است.');
        }
      });
  }
}
