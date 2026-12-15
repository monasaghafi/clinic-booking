import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding, withHashLocation } from '@angular/router';
import { HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';

import { routes } from './app.routes';
import { authInterceptor } from './interceptors/auth.interceptor';
import { provideSessionRestore } from './core/session-restore';
import { provideClinicSettings } from './services/clinic-settings.service';
import { mockBackendInterceptor } from './demo/mock-backend.interceptor';
import { environment } from '../environments/environment';

// The demo build answers every API call in the browser (no server) and
// routes with the URL hash so it works as a single static page.
const interceptors: HttpInterceptorFn[] = environment.demo
  ? [authInterceptor, mockBackendInterceptor]
  : [authInterceptor];

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    environment.demo
      ? provideRouter(routes, withComponentInputBinding(), withHashLocation())
      : provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors(interceptors)),
    provideSessionRestore(),
    provideClinicSettings()
  ]
};
