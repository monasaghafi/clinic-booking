import { IconComponent } from '../../shared/icon/icon.component';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';

import { AuthService } from '../../services/auth.service';

const HOME_BY_ROLE: Record<string, string[]> = {
  patient: ['/patient', 'doctors'],
  doctor: ['/doctor', 'today'],
  admin: ['/admin', 'dashboard']
};

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [IconComponent, FormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly email = signal('');
  readonly password = signal('');
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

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
          this.router.navigate(returnUrl ? [returnUrl] : HOME_BY_ROLE[user.role] ?? ['/login']);
        },
        error: () => {
          this.submitting.set(false);
          this.error.set('ایمیل یا رمز عبور اشتباه است.');
        }
      });
  }
}
