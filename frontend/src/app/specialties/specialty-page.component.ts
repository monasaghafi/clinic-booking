import { Component, OnInit, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Doctor, Specialty } from '../models/models';
import { DoctorsService } from '../services/doctors.service';
import { ClinicSettingsService } from '../services/clinic-settings.service';
import { AvatarCircleComponent } from '../shared/avatar-circle/avatar-circle.component';
import { FaNumberPipe } from '../shared/fa-format';
import { SeoService } from '../seo/seo.service';
import { doctorPath, idFromSlug, specialtyPath } from '../seo/slug';
import { breadcrumbSchema, clinicSchema, itemListSchema } from '../seo/structured-data';
import { IconComponent } from '../shared/icon/icon.component';
import { ServiceIconComponent, serviceTone } from '../shared/service-icon/service-icon.component';
import { WallLightComponent } from '../shared/wall-light/wall-light.component';

interface SpecialtyGroup {
  specialty: Specialty;
  doctors: Doctor[];
}

/**
 * Public, indexable pages for what patients search for: "/specialties" lists
 * every specialty the clinic offers, and "/specialties/3-قلب" lists the
 * doctors of one specialty, titled with the clinic's city
 * ("نوبت قلب در تهران"). Only active doctors (and specialties that have one)
 * are shown, matching the sitemap.
 */
@Component({
  selector: 'app-specialty-page',
  standalone: true,
  imports: [RouterLink, AvatarCircleComponent, FaNumberPipe, IconComponent, ServiceIconComponent, WallLightComponent],
  templateUrl: './specialty-page.component.html',
  styleUrl: './specialty-page.component.scss'
})
export class SpecialtyPageComponent implements OnInit {
  readonly tone = serviceTone;
  private readonly doctorsService = inject(DoctorsService);
  private readonly seo = inject(SeoService);
  readonly clinic = inject(ClinicSettingsService);

  /** Route param :specialtyId, e.g. '3-قلب'. Empty on the /specialties index. */
  readonly specialtyId = input<string>();

  readonly loading = signal(true);
  readonly groups = signal<SpecialtyGroup[]>([]);
  private readonly failed = signal(false);
  /** A specialty address that matches nothing (or no longer has an active doctor). */
  readonly notFound = computed(() => !this.loading() && !!this.specialtyId() && !this.current());

  readonly current = computed(() => {
    const id = idFromSlug(this.specialtyId());
    return id === null ? null : (this.groups().find((g) => g.specialty.id === id) ?? null);
  });
  readonly others = computed(() => this.groups().filter((g) => g !== this.current()));
  readonly inCity = computed(() => (this.clinic.settings().city ? ` در ${this.clinic.settings().city}` : ''));

  readonly doctorPath = doctorPath;
  readonly specialtyPath = specialtyPath;

  constructor() {
    // Re-describe when the data arrives and when a link moves to another
    // specialty (the same component instance stays on screen).
    effect(() => {
      this.specialtyId();
      if (this.loading() || this.failed()) return;
      untracked(() => this.describe());
    });
  }

  ngOnInit(): void {
    this.doctorsService.listDoctors().subscribe({
      next: (doctors) => {
        this.groups.set(groupBySpecialty(doctors));
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      }
    });
  }

  private describe(): void {
    const settings = this.clinic.settings();
    const home = this.seo.absoluteUrl('/');
    const index = this.seo.absoluteUrl('/specialties');
    const current = this.current();
    const people = (doctors: Doctor[]) =>
      doctors.map((d) => ({ name: d.user.full_name, url: this.seo.absoluteUrl(doctorPath(d)) }));

    if (this.notFound()) {
      this.seo.setNotFound('این تخصص پیدا نشد');
      return;
    }
    if (!current) {
      const names = this.groups().map((g) => g.specialty.name);
      this.seo.setPage({
        title: `تخصص‌های پزشکی${this.inCity()}`,
        description:
          `نوبت‌دهی آنلاین ${settings.clinic_name}${this.inCity()} در تخصص‌های ${names.join('، ')}.` +
          ' پزشک را انتخاب کنید و ساعت خالی را رزرو کنید.',
        path: '/specialties',
        jsonLd: [
          clinicSchema(settings, home),
          itemListSchema(
            'تخصص‌ها',
            this.groups().map((g) => ({ name: g.specialty.name, url: this.seo.absoluteUrl(specialtyPath(g.specialty)) }))
          ),
          breadcrumbSchema([
            { name: settings.clinic_name, url: home },
            { name: 'تخصص‌ها', url: index }
          ])
        ]
      });
      return;
    }

    const { specialty, doctors } = current;
    const url = this.seo.absoluteUrl(specialtyPath(specialty));
    this.seo.setPage({
      title: `نوبت ${specialty.name}${this.inCity()}`,
      description:
        specialty.description ||
        `نوبت‌دهی آنلاین ${specialty.name}${this.inCity()} در ${settings.clinic_name}: ` +
          `${doctors.map((d) => d.user.full_name).join('، ')}. ساعت خالی را ببینید و حضوری یا آنلاین رزرو کنید.`,
      path: specialtyPath(specialty),
      jsonLd: [
        itemListSchema(`پزشکان ${specialty.name}`, people(doctors)),
        breadcrumbSchema([
          { name: settings.clinic_name, url: home },
          { name: 'تخصص‌ها', url: index },
          { name: specialty.name, url }
        ])
      ]
    });
  }
}

export function groupBySpecialty(doctors: Doctor[]): SpecialtyGroup[] {
  const groups = new Map<number, SpecialtyGroup>();
  for (const doctor of doctors) {
    const group = groups.get(doctor.specialty.id) ?? { specialty: doctor.specialty, doctors: [] };
    group.doctors.push(doctor);
    groups.set(doctor.specialty.id, group);
  }
  return [...groups.values()].sort((a, b) => a.specialty.name.localeCompare(b.specialty.name, 'fa'));
}
