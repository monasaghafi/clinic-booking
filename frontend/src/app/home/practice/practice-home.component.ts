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
  imports: [AvatarCircleComponent, IconComponent, ServiceIconComponent, DecimalPipe, RouterLink],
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

  readonly startingPrice = computed(() => {
    const prices = this.services().map((service) => service.effective_price);
    return prices.length ? Math.min(...prices) : this.doctor().visit_price;
  });

  readonly about = computed(() => this.settings().about || this.doctor().bio || '');

  readonly highlights = [
    { title: 'رزرو آنلاین ۲۴ ساعته', text: 'بدون تماس و انتظار، ساعت خالی را خودتان انتخاب کنید.' },
    { title: 'پرداخت امن', text: 'پرداخت از درگاه بانکی و تایید فوری نوبت.' },
    { title: 'یادآوری خودکار', text: 'پیش از نوبت، پیامک یادآوری برایتان ارسال می‌شود.' },
    { title: 'پرونده پزشکی آنلاین', text: 'نسخه و توصیه‌های پزشک همیشه در دسترس شماست.' }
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
