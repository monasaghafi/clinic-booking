import { Component, computed, inject, signal } from '@angular/core';

import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../services/auth.service';
import { DoctorsService } from '../services/doctors.service';
import { Doctor, Specialty } from '../models/models';
import { PillOption, PillToggleComponent } from '../shared/pill-toggle/pill-toggle.component';
import { BookingPreviewComponent } from '../shared/booking-preview/booking-preview.component';
import { AvatarCircleComponent } from '../shared/avatar-circle/avatar-circle.component';
import { ClinicSettingsService } from '../services/clinic-settings.service';
import { PracticeHomeComponent } from './practice/practice-home.component';
import { DemoModeSwitchComponent } from '../demo/demo-mode-switch.component';
import { environment } from '../../environments/environment';
import { bookingUrl } from '../shared/booking-url';
import { NextSlotService } from '../services/next-slot.service';
import { FaNumberPipe, FaSlotPipe } from '../shared/fa-format';
import { AsyncPipe } from '@angular/common';
import { IconComponent } from '../shared/icon/icon.component';

const ALL_SPECIALTIES = -1;

const HOME_BY_ROLE: Record<string, string> = {
  patient: '/patient/doctors',
  doctor: '/doctor/today',
  admin: '/admin/dashboard'
};

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [AvatarCircleComponent, BookingPreviewComponent, PillToggleComponent, RouterLink, PracticeHomeComponent, DemoModeSwitchComponent, FaNumberPipe, FaSlotPipe, AsyncPipe, IconComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent {
  private readonly authService = inject(AuthService);
  private readonly doctorsService = inject(DoctorsService);
  private readonly router = inject(Router);
  private readonly nextSlots = inject(NextSlotService);

  nextOf(doctorId: number) {
    return this.nextSlots.next(doctorId);
  }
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
    { title: 'پزشک را انتخاب کنید', text: 'تخصص، مدت و هزینه ویزیت هر پزشک در همین صفحه آمده است.' },
    { title: 'یک ساعت خالی بزنید', text: 'فقط ساعت‌هایی را می‌بینید که هنوز کسی رزرو نکرده است.' },
    { title: 'نحوه پرداخت را انتخاب کنید', text: 'پرداخت آنلاین نوبت را فوری تایید می‌کند؛ پرداخت در کلینیک هم ممکن است.' }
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

  /** Public pages send visitors through sign-in, keeping the time they picked. */
  bookWith(doctorId: number, date?: string, slot?: string | null): void {
    this.router.navigate(['/login'], { queryParams: { returnUrl: bookingUrl(doctorId, { date, slot }) } });
  }
}
