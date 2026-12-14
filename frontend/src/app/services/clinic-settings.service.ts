import { APP_INITIALIZER, Injectable, Provider, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, firstValueFrom, of, tap } from 'rxjs';

import { environment } from '../../environments/environment';
import { ClinicSettings } from '../models/models';

const DEFAULT_SETTINGS: ClinicSettings = {
  mode: 'multi_doctor',
  clinic_name: 'کلینیک آنلاین',
  primary_doctor: null
};

/**
 * Site-wide settings from GET /settings, loaded once at startup. The mode
 * decides how the public site and booking look: a clinic with several
 * doctors, or a single doctor's own practice with several services.
 */
@Injectable({ providedIn: 'root' })
export class ClinicSettingsService {
  private readonly http = inject(HttpClient);

  readonly settings = signal<ClinicSettings>(DEFAULT_SETTINGS);
  readonly isSingleDoctor = computed(
    () => this.settings().mode === 'single_doctor' && !!this.settings().primary_doctor
  );
  readonly primaryDoctor = computed(() => (this.isSingleDoctor() ? this.settings().primary_doctor! : null));
  readonly clinicName = computed(() => this.settings().clinic_name || DEFAULT_SETTINGS.clinic_name);

  load(): Observable<ClinicSettings> {
    return this.http.get<ClinicSettings>(`${environment.apiUrl}/settings`).pipe(
      tap((settings) => this.settings.set(settings)),
      // An unreachable API must not stop the app from starting.
      catchError(() => of(this.settings()))
    );
  }

  /** Used after the admin saves new settings, so the whole app follows at once. */
  set(settings: ClinicSettings): void {
    this.settings.set(settings);
  }
}

export function provideClinicSettings(): Provider {
  return {
    provide: APP_INITIALIZER,
    useFactory: () => {
      const service = inject(ClinicSettingsService);
      return () => firstValueFrom(service.load());
    },
    multi: true
  };
}
