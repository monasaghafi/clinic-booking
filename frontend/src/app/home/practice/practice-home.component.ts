import { FaNumberPipe } from '../../shared/fa-format';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';

import { Router, RouterLink } from '@angular/router';

import { ClinicSettings, Doctor, Service } from '../../models/models';
import { DoctorsService } from '../../services/doctors.service';
import { bookingUrl } from '../../shared/booking-url';
import { BookingPreviewComponent } from '../../shared/booking-preview/booking-preview.component';
import { ServiceIconComponent, serviceIcon } from '../../shared/service-icon/service-icon.component';
import { SeoService } from '../../seo/seo.service';
import { doctorPath } from '../../seo/slug';
import { clinicSchema, faqSchema, physicianSchema } from '../../seo/structured-data';
import { IconComponent } from '../../shared/icon/icon.component';
import { WallLightComponent } from '../../shared/wall-light/wall-light.component';

/**
 * Public home page of a single doctor's practice (clinic mode
 * "single_doctor"): the doctor, what they offer, and booking per service.
 */
@Component({
  selector: 'app-practice-home',
  standalone: true,
  imports: [BookingPreviewComponent, RouterLink, FaNumberPipe, IconComponent, ServiceIconComponent, WallLightComponent],
  templateUrl: './practice-home.component.html',
  styleUrl: './practice-home.component.scss'
})
export class PracticeHomeComponent implements OnInit {
  private readonly doctorsService = inject(DoctorsService);
  private readonly router = inject(Router);
  private readonly seo = inject(SeoService);

  readonly settings = input.required<ClinicSettings>();
  readonly doctor = input.required<Doctor>();

  readonly fieldIcon = computed(() => serviceIcon(this.doctor().specialty.name));
  readonly services = signal<Service[]>([]);
  readonly loading = signal(true);

  readonly phoneHref = computed(() => 'tel:' + (this.settings().phone || '').replace(/[^\d+]/g, ''));
  readonly whatsappHref = computed(() => {
    const digits = (this.settings().phone || '').replace(/\D/g, '').replace(/^0/, '98');
    return 'https://wa.me/' + digits;
  });



  readonly about = computed(() => this.settings().about || this.doctor().bio || '');


  readonly faqs = [
    { q: 'چطور نوبت بگیرم؟', a: 'خدمت را انتخاب کنید، یک روز و ساعت خالی بزنید و نحوه پرداخت را انتخاب کنید: آنلاین، یا در مطب.' },
    { q: 'می‌توانم نوبت را لغو کنم؟', a: 'بله، از صفحه «نوبت‌های من» در حساب‌تان.' },
    { q: 'رسید پرداخت را کجا ببینم؟', a: 'رسید هر پرداخت کنار همان نوبت در حساب شما می‌ماند.' },
    { q: 'یادآوری نوبت می‌فرستید؟', a: 'بله، پیش از وقت ویزیت یک پیامک یادآوری فرستاده می‌شود.' }
  ];

  ngOnInit(): void {
    this.doctorsService.listServices(this.doctor().id).subscribe({
      next: (services) => {
        this.services.set(services);
        this.loading.set(false);
        this.describe(services);
      },
      error: () => {
        this.loading.set(false);
        this.describe([]);
      }
    });
  }

  private describe(services: Service[]): void {
    const settings = this.settings();
    const doctor = this.doctor();
    const city = settings.city ? ` در ${settings.city}` : '';
    const home = this.seo.absoluteUrl('/');
    this.seo.setPage({
      title: `نوبت‌دهی آنلاین ${doctor.user.full_name}، ${doctor.specialty.name}${city}`,
      description:
        settings.tagline ||
        this.about() ||
        `نوبت ${doctor.user.full_name}، ${doctor.specialty.name}${city}: ${services.map((s) => s.name).join('، ')}.`,
      path: '/',
      image: doctor.user.avatar_url,
      jsonLd: [
        physicianSchema(doctor, settings, this.seo.absoluteUrl(doctorPath(doctor)), {
          image: doctor.user.avatar_url ? this.seo.absoluteUrl(doctor.user.avatar_url) : null,
          services,
          clinicUrl: home
        }),
        clinicSchema(settings, home),
        faqSchema(this.faqs)
      ]
    });
  }

  book(service?: Service, date?: string, slot?: string | null): void {
    const target = bookingUrl(this.doctor().id, { service: service?.id, date, slot });
    this.router.navigate(['/login'], { queryParams: { returnUrl: target } });
  }
}
