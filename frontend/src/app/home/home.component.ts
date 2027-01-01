import { Component, computed, inject, signal } from '@angular/core';

import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../services/auth.service';
import { DoctorsService } from '../services/doctors.service';
import { Doctor, Specialty } from '../models/models';
import { PillOption, PillToggleComponent } from '../shared/pill-toggle/pill-toggle.component';
import { DayBoardComponent } from './day-board/day-board.component';
import { ClinicSettingsService } from '../services/clinic-settings.service';
import { PracticeHomeComponent } from './practice/practice-home.component';
import { DemoModeSwitchComponent } from '../demo/demo-mode-switch.component';
import { environment } from '../../environments/environment';
import { ServiceIconComponent, serviceTone } from '../shared/service-icon/service-icon.component';
import { FaNumberPipe } from '../shared/fa-format';
import { bookingUrl } from '../shared/booking-url';
import { SeoService } from '../seo/seo.service';
import { doctorPath, specialtyPath } from '../seo/slug';
import { clinicSchema, faqSchema } from '../seo/structured-data';
import { groupBySpecialty } from '../specialties/specialty-page.component';
import { IconComponent } from '../shared/icon/icon.component';
import { WallLightComponent } from '../shared/wall-light/wall-light.component';
import { EmptyStateComponent } from '../shared/empty-state/empty-state.component';

const ALL_SPECIALTIES = -1;

const HOME_BY_ROLE: Record<string, string> = {
  patient: '/patient/doctors',
  doctor: '/doctor/today',
  admin: '/admin/dashboard'
};

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [DayBoardComponent, PillToggleComponent, RouterLink, FaNumberPipe, PracticeHomeComponent, DemoModeSwitchComponent, IconComponent, ServiceIconComponent, WallLightComponent, EmptyStateComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent {
  private readonly authService = inject(AuthService);
  private readonly doctorsService = inject(DoctorsService);
  private readonly router = inject(Router);
  private readonly seo = inject(SeoService);
  readonly clinic = inject(ClinicSettingsService);
  readonly isDemo = environment.demo;

  readonly loading = signal(true);
  readonly doctors = signal<Doctor[]>([]);
  readonly selectedSpecialty = signal<number>(ALL_SPECIALTIES);

  readonly faqs = [
    { q: 'برای نوبت گرفتن باید حساب بسازم؟', a: 'بله. با ایمیل و شماره موبایل یک حساب می‌سازید تا نوبت، رسید پرداخت و پرونده‌تان یک‌جا بماند.' },
    { q: 'هزینه ویزیت را کی می‌پردازم؟', a: 'بعد از انتخاب ساعت، یا همان‌جا از درگاه بانکی می‌پردازید و نوبت فوری تایید می‌شود، یا پرداخت را به روز ویزیت در کلینیک می‌گذارید.' },
    { q: 'اگر نتوانم بیایم چه کنم؟', a: 'از صفحه «نوبت‌های من» نوبت را لغو کنید تا ساعتش برای بیمار دیگری آزاد شود.' },
    { q: 'یادآوری نوبت می‌فرستید؟', a: 'بله، پیش از وقت ویزیت یک پیامک یادآوری به شماره‌ای که ثبت کرده‌اید فرستاده می‌شود.' },
    { q: 'نسخه و توصیه‌های پزشک را کجا ببینم؟', a: 'بعد از ویزیت، آن‌چه پزشک ثبت می‌کند در صفحه «پرونده پزشکی» حساب شما می‌ماند.' }
  ];

  scrollTo(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  readonly steps = [
    { icon: 'profile' as const, title: 'وارد حساب شوید', text: 'اگر حساب ندارید با ایمیل و شماره موبایل یکی بسازید. ساعتی که زده‌اید سر جایش می‌ماند.' },
    { icon: 'video' as const, title: 'حضوری یا آنلاین', text: 'ویزیت حضوری در کلینیک است. برای ویزیت آنلاین، سر ساعت در حساب‌تان دکمه تماس تصویری می‌آید.' },
    { icon: 'card' as const, title: 'پرداخت', text: 'پرداخت آنلاین نوبت را همان لحظه تایید می‌کند. می‌توانید هزینه را روز ویزیت در کلینیک هم بپردازید.' }
  ];

  readonly specialtyOptions = computed<PillOption<number>[]>(() => {
    const bySpecialtyId = new Map<number, Specialty>();
    for (const doctor of this.doctors()) {
      bySpecialtyId.set(doctor.specialty.id, doctor.specialty);
    }
    return [
      { label: 'همه', value: ALL_SPECIALTIES },
      ...[...bySpecialtyId.values()].map((specialty) => ({ label: specialty.name, value: specialty.id }))
    ];
  });

  readonly filteredDoctors = computed(() => {
    const specialtyId = this.selectedSpecialty();
    if (specialtyId === ALL_SPECIALTIES) {
      return this.doctors();
    }
    return this.doctors().filter((doctor) => doctor.specialty.id === specialtyId);
  });

  constructor() {
    const user = this.authService.currentUser();
    if (user) {
      this.router.navigateByUrl(HOME_BY_ROLE[user.role] ?? '/login');
      return;
    }

    // Loaded even in single-doctor mode: cheap, and the demo can switch modes live.
    this.doctorsService.listDoctors().subscribe({
      next: (doctors) => {
        this.doctors.set(doctors);
        this.loading.set(false);
        this.describe();
      },
      error: () => this.loading.set(false)
    });
  }

  readonly specialtyPath = specialtyPath;
  readonly tone = serviceTone;
  /** Footer links to each specialty page: helps visitors and search engines find them. */
  readonly specialtyGroups = computed(() => groupBySpecialty(this.doctors()));

  private describe(): void {
    // A single doctor's practice describes itself (PracticeHomeComponent).
    if (this.clinic.primaryDoctor()) return;
    const settings = this.clinic.settings();
    const city = settings.city ? ` در ${settings.city}` : '';
    const home = this.seo.absoluteUrl('/');
    const specialties = this.specialtyGroups().map((g) => g.specialty.name);
    this.seo.setPage({
      title: `نوبت‌دهی آنلاین پزشکان${city}`,
      description:
        settings.tagline ||
        `نوبت آنلاین ${settings.clinic_name}${city}` +
          (specialties.length ? ` در تخصص‌های ${specialties.join('، ')}` : '') +
          '. ساعت خالی همه پزشکان روی یک صفحه؛ ویزیت حضوری یا آنلاین.',
      path: '/',
      jsonLd: [
        clinicSchema(
          settings,
          home,
          this.doctors().map((d) => ({ name: d.user.full_name, url: this.seo.absoluteUrl(doctorPath(d)) }))
        ),
        faqSchema(this.faqs)
      ]
    });
  }

  /** Public pages send visitors through sign-in, keeping the time they picked. */
  bookWith(doctorId: number, date?: string, slot?: string | null): void {
    this.router.navigate(['/login'], { queryParams: { returnUrl: bookingUrl(doctorId, { date, slot }) } });
  }
}
