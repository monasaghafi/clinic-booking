import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding, withHashLocation } from '@angular/router';
import { HttpInterceptorFn, provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideClientHydration } from '@angular/platform-browser';

import { routes } from './app.routes';
import { authInterceptor } from './interceptors/auth.interceptor';
import { provideSessionRestore } from './core/session-restore';
import { provideClinicSettings } from './services/clinic-settings.service';
import { mockBackendInterceptor } from './demo/mock-backend.interceptor';
import { serverApiInterceptor } from './interceptors/server-api.interceptor';
import { environment } from '../environments/environment';

// The demo build answers every API call in the browser (no server) and
// routes with the URL hash so it works as a single static page.
// serverApiInterceptor only acts during the server render (see app.config.server.ts).
const interceptors: HttpInterceptorFn[] = environment.demo
  ? [authInterceptor, mockBackendInterceptor]
  : [authInterceptor, serverApiInterceptor];

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    environment.demo
      ? provideRouter(routes, withComponentInputBinding(), withHashLocation())
      : provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch(), withInterceptors(interceptors)),
    // Public pages are rendered on the server (server.ts); the browser picks
    // up that page instead of drawing it again. The demo build has no server.
    ...(environment.demo ? [] : [provideClientHydration()]),
    provideSessionRestore(),
    provideClinicSettings()
  ]
};
