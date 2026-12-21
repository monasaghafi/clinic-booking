import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering } from '@angular/platform-server';

import { appConfig } from './app.config';
import { environment } from '../environments/environment';
import { SITE_URL } from './seo/seo.service';
import { SERVER_API_TIMEOUT_MS, SERVER_API_URL } from './interceptors/server-api.interceptor';

/**
 * Server render (server.ts). Public pages are rendered here so search engines
 * and link previews get the whole page; the browser then takes over.
 *
 *   API_INTERNAL_URL    where the server reaches the API (default: environment.apiUrl)
 *   SITE_URL            public address of the site, for canonical and og:url links
 *   SSR_API_TIMEOUT_MS  how long a render waits for one API call (default 5000)
 */
const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(),
    { provide: SERVER_API_URL, useValue: process.env['API_INTERNAL_URL'] || environment.apiUrl },
    { provide: SERVER_API_TIMEOUT_MS, useValue: Number(process.env['SSR_API_TIMEOUT_MS'] || 5000) },
    { provide: SITE_URL, useValue: process.env['SITE_URL'] || '' }
  ]
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
