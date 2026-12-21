import { HttpInterceptorFn } from '@angular/common/http';
import { InjectionToken, inject } from '@angular/core';
import { timeout } from 'rxjs';

import { environment } from '../../environments/environment';

/**
 * Set only in the server render (app.config.server.ts): where the server
 * reaches the API, when that differs from the browser's environment.apiUrl
 * (e.g. http://backend:8000 inside Docker).
 */
export const SERVER_API_URL = new InjectionToken<string>('SERVER_API_URL');

/** A slow API must not hold a server render forever: give up and render what we have. */
export const SERVER_API_TIMEOUT_MS = new InjectionToken<number>('SERVER_API_TIMEOUT_MS');

export const serverApiInterceptor: HttpInterceptorFn = (req, next) => {
  const serverUrl = inject(SERVER_API_URL, { optional: true });
  if (!serverUrl) return next(req);

  const base = serverUrl.replace(/\/+$/, '');
  const url = req.url.startsWith(environment.apiUrl) ? base + req.url.slice(environment.apiUrl.length) : req.url;
  const ms = inject(SERVER_API_TIMEOUT_MS, { optional: true }) ?? 5000;
  return next(req.clone({ url })).pipe(timeout(ms));
};
