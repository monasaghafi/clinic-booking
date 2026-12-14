import { Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

import { AuthService } from '../../services/auth.service';
import { RailNavComponent, RailNavItem } from '../../shared/rail-nav/rail-nav.component';
import { TopbarComponent } from '../../shared/topbar/topbar.component';

const CRUMB_BY_SEGMENT: Record<string, string> = {
  today: 'داشبورد پزشک',
  appointments: 'همه‌ی نوبت‌ها',
  services: 'خدمات من',
  profile: 'پروفایل پزشک',
  notifications: 'اعلان‌ها'
};

@Component({
  selector: 'app-doctor-shell',
  standalone: true,
  imports: [RouterOutlet, RailNavComponent, TopbarComponent],
  templateUrl: './doctor-shell.component.html',
  styleUrl: './doctor-shell.component.scss'
})
export class DoctorShellComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly navItems: RailNavItem[] = [
    { label: 'برنامه امروز', icon: 'today', route: ['/doctor', 'today'] },
    { label: 'همه نوبت‌ها', icon: 'appointments', route: ['/doctor', 'appointments'] },
    { label: 'خدمات من', icon: 'services', route: ['/doctor', 'services'] },
    { label: 'پروفایل', icon: 'profile', route: ['/doctor', 'profile'] }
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
    const segment = url.split('?')[0].split('/')[2] ?? 'today';
    return CRUMB_BY_SEGMENT[segment] ?? 'داشبورد پزشک';
  }
}
