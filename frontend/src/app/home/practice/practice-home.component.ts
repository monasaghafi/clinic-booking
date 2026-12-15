import { RevealDirective } from '../../shared/reveal/reveal.directive';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

import { ClinicSettings, Doctor, Service } from '../../models/models';
import { DoctorsService } from '../../services/doctors.service';
import { AvatarCircleComponent } from '../../shared/avatar-circle/avatar-circle.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { ServiceIconComponent } from '../../shared/service-icon/service-icon.component';

/**
 * Public home page of a single doctor's practice (clinic mode
 * "single_doctor"): the doctor, what they offer, and booking per service.
 */
@Component({
  selector: 'app-practice-home',
  standalone: true,
  imports: [AvatarCircleComponent, IconComponent, ServiceIconComponent, DecimalPipe, RouterLink, RevealDirective],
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

  readonly expanded = signal<number | null>(null);
  readonly phoneHref = computed(() => 'tel:' + (this.settings().phone || '').replace(/[^\d+]/g, ''));
  readonly whatsappHref = computed(() => {
    const digits = (this.settings().phone || '').replace(/\D/g, '').replace(/^0/, '98');
    return 'https://wa.me/' + digits;
  });

  scrollTop(): void {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  toggle(id: number): void {
    this.expanded.set(this.expanded() === id ? null : id);
  }

  readonly about = computed(() => this.settings().about || this.doctor().bio || '');

  readonly highlights = [
    { title: 'رزرو آنلاین ۲۴ ساعته', text: 'بدون تماس و انتظار، ساعت خالی را خودتان انتخاب کنید.' },
    { title: 'پرداخت امن', text: 'پرداخت از درگاه بانکی و تایید فوری نوبت.' },
    { title: 'یادآوری خودکار', text: 'پیش از نوبت، پیامک یادآوری برایتان ارسال می‌شود.' },
    { title: 'پرونده پزشکی آنلاین', text: 'نسخه و توصیه‌های پزشک همیشه در دسترس شماست.' }
  ];

  readonly faqs = [
    { q: 'چطور نوبت بگیرم؟', a: 'خدمت مورد نظر را انتخاب کنید، روز و ساعت خالی را بزنید و نوبت را ثبت کنید.' },
    { q: 'آیا می‌توانم نوبت را لغو کنم؟', a: 'بله، از بخش «نوبت‌های من» در پنل بیمار می‌توانید نوبت را لغو کنید.' },
    { q: 'پرداخت چگونه انجام می‌شود؟', a: 'پرداخت از طریق درگاه امن بانکی انجام می‌شود و رسید آن در پرونده شما می‌ماند.' },
    { q: 'آیا یادآوری نوبت دریافت می‌کنم؟', a: 'بله، پیش از زمان نوبت یادآوری خودکار برایتان ارسال می‌شود.' }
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

  book(service?: Service): void {
    const target = `/patient/doctors/${this.doctor().id}${service ? `?service=${service.id}` : ''}`;
    this.router.navigate(['/login'], { queryParams: { returnUrl: target } });
  }
}
