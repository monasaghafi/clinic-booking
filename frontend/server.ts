import { APP_BASE_HREF } from '@angular/common';
import { CommonEngine } from '@angular/ssr';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

import bootstrap from './src/main.server';
import { isPublicUrl } from './src/app/seo/seo.service';

/*
 * Production web server for the Angular app (Dockerfile runs it).
 *  - Public pages (home, doctor and specialty pages) are rendered on the
 *    server, so search engines and link previews read the full page.
 *  - Signed-in areas (/patient, /doctor, /admin, …) get the plain app shell
 *    and render in the browser, as before; they are noindex anyway.
 *  - /sitemap.xml and /robots.txt come from the API (GET /seo/...).
 *
 * Environment: PORT (default 4000), API_INTERNAL_URL (where this server
 * reaches the API), SITE_URL (public address, for canonical links).
 */

const API_URL = (process.env['API_INTERNAL_URL'] || 'http://localhost:8000').replace(/\/+$/, '');

export function app(): express.Express {
  const server = express();
  const serverDistFolder = dirname(fileURLToPath(import.meta.url));
  const browserDistFolder = resolve(serverDistFolder, '../browser');
  const indexHtml = join(serverDistFolder, 'index.server.html');
  const shellHtml = join(browserDistFolder, 'index.csr.html');

  const commonEngine = new CommonEngine();

  server.set('view engine', 'html');
  server.set('views', browserDistFolder);
  server.disable('x-powered-by');

  for (const [path, type] of [
    ['/sitemap.xml', 'application/xml; charset=utf-8'],
    ['/robots.txt', 'text/plain; charset=utf-8']
  ] as const) {
    server.get(path, async (_req, res) => {
      try {
        const upstream = await fetch(`${API_URL}/seo${path}`);
        res.status(upstream.status).type(type).set('Cache-Control', 'public, max-age=3600');
        res.send(await upstream.text());
      } catch {
        res.status(503).type('text/plain').send('Temporarily unavailable');
      }
    });
  }

  // Built files (hashed names) can be cached for a long time.
  server.get(
    '**',
    express.static(browserDistFolder, {
      maxAge: '1y',
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
      }
    })
  );

  server.get('**', (req, res, next) => {
    const { protocol, originalUrl, baseUrl, headers } = req;

    if (!isPublicUrl(originalUrl)) {
      res.set('Cache-Control', 'no-cache').set('X-Robots-Tag', 'noindex, nofollow').sendFile(shellHtml);
      return;
    }

    commonEngine
      .render({
        bootstrap,
        documentFilePath: indexHtml,
        url: `${protocol}://${headers.host}${originalUrl}`,
        publicPath: browserDistFolder,
        providers: [{ provide: APP_BASE_HREF, useValue: baseUrl }]
      })
      .then((html) => res.set('Cache-Control', 'no-cache').send(html))
      .catch((err) => next(err));
  });

  return server;
}

function run(): void {
  const port = process.env['PORT'] || 4000;
  const server = app();
  server.listen(port, () => {
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

run();
