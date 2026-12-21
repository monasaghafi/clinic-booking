import { DOCUMENT } from '@angular/common';
import { Injectable, InjectionToken, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs';

import { ClinicSettingsService } from '../services/clinic-settings.service';

/**
 * Public address of the site, e.g. https://clinic.example (no trailing slash).
 * The server render provides it from SITE_URL; in the browser it defaults to
 * the page's own origin.
 */
export const SITE_URL = new InjectionToken<string>('SITE_URL');

export interface PageSeo {
  /** Page title without the clinic name; the clinic name is added after it. */
  title: string;
  description: string;
  /** Path of the page's own canonical address, e.g. /doctors/3-دکتر-سارا. */
  path: string;
  /** Picture for link previews (Telegram, WhatsApp, X…). */
  image?: string | null;
  type?: 'website' | 'profile';
  /** Schema.org data, written as JSON-LD. */
  jsonLd?: object | object[];
}

/** Pages search engines should see; everything else is marked noindex. */
const PUBLIC_PATHS = [/^\/$/, /^\/home(\/|$)/, /^\/doctors\//, /^\/specialties(\/|$)/];

export function isPublicUrl(url: string): boolean {
  const path = url.split(/[?#]/)[0] || '/';
  return PUBLIC_PATHS.some((re) => re.test(path));
}

const DESCRIPTION_LIMIT = 160;

/** Collapses whitespace and cuts text to a search-snippet length. */
export function snippet(text: string | null | undefined, limit = DESCRIPTION_LIMIT): string {
  const flat = (text ?? '').replace(/\s+/g, ' ').trim();
  return flat.length <= limit ? flat : `${flat.slice(0, limit - 1).replace(/\s+\S*$/, '')}…`;
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly clinic = inject(ClinicSettingsService);
  private readonly configuredSiteUrl = inject(SITE_URL, { optional: true });

  get siteUrl(): string {
    return (this.configuredSiteUrl || this.doc.location?.origin || '').replace(/\/+$/, '');
  }

  /** Resets the head on every navigation; public pages then fill it in. */
  init(): void {
    this.router.events
      .pipe(filter((e): e is NavigationStart => e instanceof NavigationStart))
      .subscribe((e) => this.reset(isPublicUrl(e.url)));
  }

  absoluteUrl(path: string): string {
    if (/^https?:\/\//.test(path)) return path;
    const clean = path.startsWith('/') ? path : `/${path}`;
    return this.siteUrl + encodeURI(decodeSafe(clean));
  }

  setPage(page: PageSeo): void {
    const clinicName = this.clinic.clinicName();
    const title = page.title === clinicName ? clinicName : `${page.title} | ${clinicName}`;
    const description = snippet(page.description);
    const url = this.absoluteUrl(page.path);
    const image = this.imageUrl(page.image);

    this.title.setTitle(title);
    this.setName('description', description);
    this.setName('robots', 'index, follow');
    this.setProperty('og:title', title);
    this.setProperty('og:description', description);
    this.setProperty('og:url', url);
    this.setProperty('og:type', page.type ?? 'website');
    this.setProperty('og:site_name', clinicName);
    this.setProperty('og:locale', 'fa_IR');
    this.setName('twitter:card', image ? 'summary_large_image' : 'summary');
    this.setName('twitter:title', title);
    this.setName('twitter:description', description);
    if (image) {
      this.setProperty('og:image', image);
      this.setName('twitter:image', image);
    } else {
      this.meta.removeTag('property="og:image"');
      this.meta.removeTag('name="twitter:image"');
    }
    this.setCanonical(url);
    this.setJsonLd(page.jsonLd ?? null);
  }

  /** A public address that matches nothing: keep it out of search results. */
  setNotFound(title: string): void {
    this.reset(false);
    this.title.setTitle(`${title} | ${this.clinic.clinicName()}`);
  }

  private reset(isPublic: boolean): void {
    const clinicName = this.clinic.clinicName();
    this.title.setTitle(clinicName);
    this.setName('robots', isPublic ? 'index, follow' : 'noindex, nofollow');
    this.setName('description', snippet(this.clinic.settings().tagline || this.clinic.settings().about || clinicName));
    for (const tag of ['og:title', 'og:description', 'og:url', 'og:type', 'og:image']) {
      this.meta.removeTag(`property="${tag}"`);
    }
    for (const tag of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) {
      this.meta.removeTag(`name="${tag}"`);
    }
    this.setCanonical(null);
    this.setJsonLd(null);
  }

  private imageUrl(image: string | null | undefined): string | null {
    // Link previews (Telegram, WhatsApp, X…) don't show SVG or inline images.
    if (!image || image.startsWith('data:') || /\.svg(\?|$)/i.test(image)) return null;
    return this.absoluteUrl(image);
  }

  private setName(name: string, content: string): void {
    this.meta.updateTag({ name, content });
  }

  private setProperty(property: string, content: string): void {
    this.meta.updateTag({ property, content });
  }

  private setCanonical(url: string | null): void {
    let link = this.doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!url) {
      link?.remove();
      return;
    }
    if (!link) {
      link = this.doc.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.doc.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }

  private setJsonLd(data: object | object[] | null): void {
    this.doc.head.querySelector('script#seo-jsonld')?.remove();
    if (!data) return;
    const script = this.doc.createElement('script');
    script.id = 'seo-jsonld';
    script.type = 'application/ld+json';
    // '<' escaped so text from the database can never close the script tag.
    script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
    this.doc.head.appendChild(script);
  }
}

function decodeSafe(path: string): string {
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}
