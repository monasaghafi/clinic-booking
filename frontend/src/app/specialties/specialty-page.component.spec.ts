import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { SpecialtyPageComponent, groupBySpecialty } from './specialty-page.component';
import { ClinicSettingsService } from '../services/clinic-settings.service';
import { SITE_URL } from '../seo/seo.service';
import { makeDoctor, makeUser } from '../testing';

describe('SpecialtyPageComponent', () => {
  let http: HttpTestingController;
  const heart = { id: 1, name: 'قلب' };
  const skin = { id: 2, name: 'پوست' };
  const doctors = [
    makeDoctor({ id: 3, specialty: heart, user: makeUser({ id: 13, full_name: 'دکتر سارا احمدی', role: 'doctor' }) }),
    makeDoctor({ id: 4, specialty: skin, user: makeUser({ id: 14, full_name: 'دکتر علی کریمی', role: 'doctor' }) })
  ];

  function create(specialtyId?: string) {
    TestBed.configureTestingModule({
      imports: [SpecialtyPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SITE_URL, useValue: 'https://clinic.example' }
      ]
    });
    TestBed.inject(ClinicSettingsService).set({ mode: 'multi_doctor', clinic_name: 'کلینیک نمونه', city: 'تهران' });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(SpecialtyPageComponent);
    if (specialtyId) fixture.componentRef.setInput('specialtyId', specialtyId);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/doctors')).flush(doctors);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
    TestBed.inject(DOCUMENT).head.querySelectorAll('link[rel="canonical"], #seo-jsonld').forEach((el) => el.remove());
  });

  it('lists the doctors of one specialty under a "specialty in city" title', () => {
    const fixture = create('1-قلب');
    const el: HTMLElement = fixture.nativeElement;
    const doc = TestBed.inject(DOCUMENT);

    expect(el.querySelector('h1')!.textContent).toContain('نوبت قلب در تهران');
    const links = Array.from(el.querySelectorAll<HTMLAnchorElement>('.doctors h2 a'));
    expect(links.map((a) => a.textContent!.trim())).toEqual(['دکتر سارا احمدی']);
    expect(decodeURI(links[0].getAttribute('href')!)).toBe('/doctors/3-دکتر-سارا-احمدی');
    // Links to the other specialties
    expect(el.querySelector('.chips a')!.textContent).toContain('پوست');

    expect(doc.title).toBe('نوبت قلب در تهران | کلینیک نمونه');
    expect(decodeURI(doc.head.querySelector('link[rel="canonical"]')!.getAttribute('href')!)).toBe(
      'https://clinic.example/specialties/1-قلب'
    );
    const jsonLd = JSON.parse(doc.getElementById('seo-jsonld')!.textContent!);
    expect(jsonLd.map((d: { '@type': string }) => d['@type'])).toEqual(['ItemList', 'BreadcrumbList']);
  });

  it('lists every specialty on the index page', () => {
    const fixture = create();
    const names = Array.from(fixture.nativeElement.querySelectorAll('.specialties strong') as NodeListOf<Element>).map((n: Element) => n.textContent);
    expect(names.length).toBe(2);
    expect(TestBed.inject(DOCUMENT).title).toBe('تخصص‌های پزشکی در تهران | کلینیک نمونه');
  });

  it('says not found, and keeps it out of search, for an unknown specialty', () => {
    const fixture = create('99-نیست');
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('این تخصص پیدا نشد');
    const robots = TestBed.inject(DOCUMENT).head.querySelector('meta[name="robots"]')!.getAttribute('content');
    expect(robots).toBe('noindex, nofollow');
  });
});

describe('groupBySpecialty', () => {
  it('groups doctors by specialty', () => {
    const heart = { id: 1, name: 'قلب' };
    const groups = groupBySpecialty([
      makeDoctor({ id: 3, specialty: heart }),
      makeDoctor({ id: 4, specialty: { id: 2, name: 'پوست' } }),
      makeDoctor({ id: 5, specialty: heart })
    ]);
    expect(groups.find((g) => g.specialty.id === 1)!.doctors.map((d) => d.id)).toEqual([3, 5]);
  });
});
