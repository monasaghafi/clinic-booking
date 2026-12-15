import { Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

import { AuthService } from '../../services/auth.service';
import { RailNavComponent, RailNavItem } from '../../shared/rail-nav/rail-nav.component';
import { TopbarComponent } from '../../shared/topbar/topbar.component';

const CRUMB_BY_SEGMENT: Record<string, string> = {
  dashboard: 'داشبورد',
  specialties: 'تخصص‌ها',
  doctors: 'پزشکان',
  appointments: 'همه‌ی نوبت‌ها',
  services: 'خدمات',
  settings: 'تنظیمات سایت',
  profile: 'پروفایل ادمین',
  notifications: 'اعلان‌ها'
};

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [RouterOutlet, RailNavComponent, TopbarComponent],
  templateUrl: './admin-shell.component.html',
  styleUrl: './admin-shell.component.scss'
})
export class AdminShellComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly navItems: RailNavItem[] = [
    { label: 'داشبورد', icon: 'chart', route: ['/admin', 'dashboard'] },
    { label: 'تخصص‌ها', icon: 'tag', route: ['/admin', 'specialties'] },
    { label: 'پزشکان', icon: 'doctors', route: ['/admin', 'doctors'] },
    { label: 'خدمات', icon: 'services', route: ['/admin', 'services'] },
    { label: 'نوبت‌ها', icon: 'appointments', route: ['/admin', 'appointments'] },
    { label: 'تنظیمات سایت', icon: 'settings', route: ['/admin', 'settings'] },
    { label: 'پروفایل', icon: 'profile', route: ['/admin', 'profile'] }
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
    const segment = url.split('?')[0].split('/')[2] ?? 'dashboard';
    return CRUMB_BY_SEGMENT[segment] ?? 'پنل ادمین';
  }
}
