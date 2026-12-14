import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../services/auth.service';
import { DoctorsService } from '../services/doctors.service';
import { Doctor, Specialty } from '../models/models';
import { PillOption, PillToggleComponent } from '../shared/pill-toggle/pill-toggle.component';
import { AvatarCircleComponent } from '../shared/avatar-circle/avatar-circle.component';
import { IconComponent } from '../shared/icon/icon.component';
import { ClinicSettingsService } from '../services/clinic-settings.service';
import { RevealDirective } from '../shared/reveal/reveal.directive';
import { ServiceIconComponent } from '../shared/service-icon/service-icon.component';
import { PracticeHomeComponent } from './practice/practice-home.component';
import { DemoModeSwitchComponent } from '../demo/demo-mode-switch.component';
import { environment } from '../../environments/environment';

const ALL_SPECIALTIES = -1;

const HOME_BY_ROLE: Record<string, string> = {
  patient: '/patient/doctors',
  doctor: '/doctor/today',
  admin: '/admin/dashboard'
};

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [PillToggleComponent, AvatarCircleComponent, IconComponent, DecimalPipe, RouterLink, PracticeHomeComponent, DemoModeSwitchComponent, RevealDirective, ServiceIconComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent {
  private readonly authService = inject(AuthService);
  private readonly doctorsService = inject(DoctorsService);
  private readonly router = inject(Router);
  readonly clinic = inject(ClinicSettingsService);
  readonly isDemo = environment.demo;

  readonly loading = signal(true);
  readonly doctors = signal<Doctor[]>([]);
  readonly selectedSpecialty = signal<number>(ALL_SPECIALTIES);
  readonly specialtyCount = computed(() => this.specialtyOptions().length - 1);

  /** One tile per specialty, with how many doctors practise it. */
  readonly specialties = computed(() => {
    const counts = new Map<number, { specialty: Specialty; doctors: number }>();
    for (const doctor of this.doctors()) {
      const entry = counts.get(doctor.specialty.id) ?? { specialty: doctor.specialty, doctors: 0 };
      entry.doctors++;
      counts.set(doctor.specialty.id, entry);
    }
    return [...counts.values()];
  });

  /** Up to three portraits for the hero collage. */
  readonly heroDoctors = computed(() => this.doctors().slice(0, 3));
  readonly mainAvatar = computed(() => (this.heroDoctors() as Array<{ user?: { avatar_url?: string | null } }>)[0]?.user?.avatar_url || 'images/doctors/doctor-1.svg');

  readonly faqs = [
    { q: 'چطور نوبت بگیرم؟', a: 'پزشک یا خدمت مورد نظر را انتخاب کنید، از بین ساعت‌های خالی یکی را بزنید و رزرو را تایید کنید. کل کار چند دقیقه بیشتر طول نمی‌کشد.' },
    { q: 'پرداخت چطور انجام می‌شود؟', a: 'می‌توانید آنلاین از درگاه امن بانکی پرداخت کنید تا نوبت فوری تایید شود، یا پرداخت را به زمان حضور در کلینیک بسپارید.' },
    { q: 'اگر نتوانستم بیایم، نوبت را لغو کنم؟', a: 'بله. از بخش «نوبت‌های من» هر زمان که بخواهید نوبت را لغو می‌کنید و ساعت آن برای دیگران آزاد می‌شود.' },
    { q: 'آیا قبل از نوبت یادآوری می‌گیرم؟', a: 'بله، پیش از زمان نوبت یک پیامک یادآوری برایتان ارسال می‌شود.' },
    { q: 'پرونده و نسخه‌هایم کجا هستند؟', a: 'بعد از ویزیت، توصیه‌ها و نسخه پزشک در بخش «پرونده پزشکی» حساب شما ذخیره می‌شود و همیشه در دسترس است.' }
  ];

  scrollTo(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  readonly steps = [
    { title: 'پزشک را انتخاب کنید', text: 'بر اساس تخصص جست‌وجو کنید و هزینه ویزیت را از قبل ببینید.' },
    { title: 'زمان آزاد را رزرو کنید', text: 'نوبت‌های خالی هر روز به‌روز هستند؛ ساعتی را که مناسب شماست بزنید.' },
    { title: 'آنلاین پرداخت کنید', text: 'با درگاه امن پرداخت کنید و بلیت نوبت و یادآوری پیامکی بگیرید.' }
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
    this.doctorsService.listDoctors().subscribe((doctors) => {
      this.doctors.set(doctors);
      this.loading.set(false);
    });
  }

  bookWith(doctorId: number): void {
    this.router.navigate(['/login'], { queryParams: { returnUrl: `/patient/doctors/${doctorId}` } });
  }
}
