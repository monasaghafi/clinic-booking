import { FaNumberPipe } from '../../shared/fa-format';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';

import { Router, RouterLink } from '@angular/router';

import { ClinicSettings, Doctor, Service } from '../../models/models';
import { DoctorsService } from '../../services/doctors.service';
import { bookingUrl } from '../../shared/booking-url';
import { BookingPreviewComponent } from '../../shared/booking-preview/booking-preview.component';

/**
 * Public home page of a single doctor's practice (clinic mode
 * "single_doctor"): the doctor, what they offer, and booking per service.
 */
@Component({
  selector: 'app-practice-home',
  standalone: true,
  imports: [BookingPreviewComponent, RouterLink, FaNumberPipe],
  templateUrl: './practice-home.component.html',
  styleUrl: './practice-home.component.scss'
})
export class PracticeHomeComponent implements OnInit {
  private readonly doctorsService = inject(DoctorsService);
  private readonly router = inject(Router);

  readonly settings = input.required<ClinicSettings>();
  readonly doctor = input.required<Doctor>();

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
      },
      error: () => this.loading.set(false)
    });
  }

  book(service?: Service, date?: string, slot?: string | null): void {
    const target = bookingUrl(this.doctor().id, { service: service?.id, date, slot });
    this.router.navigate(['/login'], { queryParams: { returnUrl: target } });
  }
}
