import { Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

import { AuthService } from '../../services/auth.service';
import { RailNavComponent, RailNavItem } from '../../shared/rail-nav/rail-nav.component';
import { TopbarComponent } from '../../shared/topbar/topbar.component';
import { ClinicSettingsService } from '../../services/clinic-settings.service';

const CRUMB_BY_SEGMENT: Record<string, string> = {
  doctors: 'پزشکان کلینیک',
  appointments: 'نوبت‌های من',
  records: 'پرونده پزشکی',
  profile: 'پروفایل کاربری',
  notifications: 'اعلان‌ها'
};

@Component({
  selector: 'app-patient-shell',
  standalone: true,
  imports: [RouterOutlet, RailNavComponent, TopbarComponent],
  templateUrl: './patient-shell.component.html',
  styleUrl: './patient-shell.component.scss'
})
export class PatientShellComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly clinic = inject(ClinicSettingsService);

  readonly navItems: RailNavItem[] = [
    { label: 'رزرو نوبت', icon: 'doctors', route: ['/patient', 'doctors'] },
    { label: 'نوبت‌های من', icon: 'appointments', route: ['/patient', 'appointments'] },
    { label: 'پرونده پزشکی', icon: 'records', route: ['/patient', 'records'] },
    { label: 'پروفایل', icon: 'profile', route: ['/patient', 'profile'] }
  ];

  readonly crumb = signal(this.crumbForUrl(this.router.url));

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef))
      )
      .subscribe((event) => this.crumb.set(this.crumbForUrl((event as NavigationEnd).urlAfterRedirects)));
  }

  onLogout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  private crumbForUrl(url: string): string {
    const segment = url.split('?')[0].split('/')[2] ?? 'doctors';
    if (segment === 'doctors' && this.clinic.isSingleDoctor()) {
      return 'رزرو نوبت';
    }
    return CRUMB_BY_SEGMENT[segment] ?? 'پزشکان کلینیک';
  }
}
