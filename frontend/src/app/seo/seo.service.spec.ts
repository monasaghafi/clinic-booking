import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { Component } from '@angular/core';

import { SITE_URL, SeoService, isPublicUrl, snippet } from './seo.service';
import { ClinicSettingsService } from '../services/clinic-settings.service';

@Component({ standalone: true, template: '' })
class BlankComponent {}

describe('SeoService', () => {
  let seo: SeoService;
  let doc: Document;

  const meta = (attr: string) => doc.head.querySelector(`meta[${attr}]`)?.getAttribute('content') ?? null;
  const canonical = () => doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: BlankComponent },
          { path: 'patient/doctors', component: BlankComponent }
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SITE_URL, useValue: 'https://clinic.example/' }
      ]
    });
    TestBed.inject(ClinicSettingsService).set({ mode: 'multi_doctor', clinic_name: 'کلینیک نمونه', tagline: 'شعار کلینیک' });
    seo = TestBed.inject(SeoService);
    doc = TestBed.inject(DOCUMENT);
  });

  afterEach(() => {
    doc.head.querySelectorAll('link[rel="canonical"], #seo-jsonld').forEach((el) => el.remove());
  });

  it('writes title, description, Open Graph, canonical and JSON-LD for a page', () => {
    seo.setPage({
      title: 'نوبت دکتر سارا',
      description: 'متن کوتاه',
      path: '/doctors/3-دکتر-سارا',
      image: '/uploads/sara.jpg',
      type: 'profile',
      jsonLd: { '@type': 'Physician', name: 'سارا' }
    });

    const url = 'https://clinic.example/doctors/3-' + encodeURI('دکتر-سارا');
    expect(doc.title).toBe('نوبت دکتر سارا | کلینیک نمونه');
    expect(meta('name="description"')).toBe('متن کوتاه');
    expect(meta('name="robots"')).toBe('index, follow');
    expect(meta('property="og:title"')).toBe('نوبت دکتر سارا | کلینیک نمونه');
    expect(meta('property="og:type"')).toBe('profile');
    expect(meta('property="og:url"')).toBe(url);
    expect(meta('property="og:image"')).toBe('https://clinic.example/uploads/sara.jpg');
    expect(meta('property="og:locale"')).toBe('fa_IR');
    expect(meta('name="twitter:card"')).toBe('summary_large_image');
    expect(canonical()).toBe(url);
    expect(JSON.parse(doc.getElementById('seo-jsonld')!.textContent!)).toEqual({ '@type': 'Physician', name: 'سارا' });
  });

  it('never lets database text close the JSON-LD script', () => {
    seo.setPage({ title: 't', description: 'd', path: '/', jsonLd: { name: '</script><script>alert(1)</script>' } });
    const text = doc.getElementById('seo-jsonld')!.textContent!;
    expect(text).not.toContain('</script>');
    expect(JSON.parse(text).name).toBe('</script><script>alert(1)</script>');
  });

  it('leaves out SVG and inline pictures, which link previews cannot show', () => {
    seo.setPage({ title: 't', description: 'd', path: '/', image: 'images/doctors/doctor-1.svg' });
    expect(meta('property="og:image"')).toBeNull();
    expect(meta('name="twitter:card"')).toBe('summary');
    seo.setPage({ title: 't', description: 'd', path: '/', image: 'data:image/png;base64,xx' });
    expect(meta('property="og:image"')).toBeNull();
  });

  it('marks signed-in areas noindex and clears the previous page on navigation', async () => {
    seo.init();
    seo.setPage({ title: 't', description: 'd', path: '/', jsonLd: { a: 1 } });

    await TestBed.inject(Router).navigateByUrl('/patient/doctors');

    expect(meta('name="robots"')).toBe('noindex, nofollow');
    expect(doc.title).toBe('کلینیک نمونه');
    expect(meta('name="description"')).toBe('شعار کلینیک');
    expect(meta('property="og:title"')).toBeNull();
    expect(canonical()).toBeNull();
    expect(doc.getElementById('seo-jsonld')).toBeNull();
  });

  it('marks a missing doctor or specialty noindex', () => {
    seo.setNotFound('این پزشک پیدا نشد');
    expect(meta('name="robots"')).toBe('noindex, nofollow');
    expect(doc.title).toBe('این پزشک پیدا نشد | کلینیک نمونه');
  });
});

describe('isPublicUrl', () => {
  it('lets search engines into the home, doctor and specialty pages only', () => {
    for (const url of ['/', '/home', '/?x=1', '/doctors/3-دکتر', '/specialties', '/specialties/2-قلب']) {
      expect(isPublicUrl(url)).withContext(url).toBeTrue();
    }
    for (const url of ['/login', '/register', '/patient/doctors/3', '/doctor/today', '/admin/dashboard', '/call/5', '/doctors']) {
      expect(isPublicUrl(url)).withContext(url).toBeFalse();
    }
  });
});

describe('snippet', () => {
  it('flattens whitespace and cuts long text at a word', () => {
    expect(snippet('  یک\n\nدو  ')).toBe('یک دو');
    const long = 'کلمه '.repeat(60);
    const cut = snippet(long, 50);
    expect(cut.length).toBeLessThanOrEqual(50);
    expect(cut.endsWith('…')).toBeTrue();
    expect(cut).not.toContain('  ');
  });
});
