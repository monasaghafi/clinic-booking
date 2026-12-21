import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AdminService } from '../../services/admin.service';
import { ClinicSettingsService } from '../../services/clinic-settings.service';
import { ClinicMode, Doctor } from '../../models/models';
import { ToastService } from '../../shared/toast/toast.service';
import { IconComponent } from '../../shared/icon/icon.component';

@Component({
  selector: 'app-admin-settings',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent],
  templateUrl: './admin-settings.component.html',
  styleUrl: './admin-settings.component.scss'
})
export class AdminSettingsComponent {
  private readonly adminService = inject(AdminService);
  private readonly toastService = inject(ToastService);
  readonly clinic = inject(ClinicSettingsService);

  readonly doctors = signal<Doctor[]>([]);
  readonly saving = signal(false);

  readonly mode = signal<ClinicMode>(this.clinic.settings().mode);
  readonly clinicName = signal(this.clinic.settings().clinic_name ?? '');
  readonly tagline = signal(this.clinic.settings().tagline ?? '');
  readonly about = signal(this.clinic.settings().about ?? '');
  readonly address = signal(this.clinic.settings().address ?? '');
  readonly city = signal(this.clinic.settings().city ?? '');
  readonly phone = signal(this.clinic.settings().phone ?? '');
  readonly primaryDoctorId = signal<number | null>(
    this.clinic.settings().primary_doctor_id ?? this.clinic.settings().primary_doctor?.id ?? null
  );

  readonly modes: { value: ClinicMode; title: string; text: string }[] = [
    {
      value: 'multi_doctor',
      title: 'کلینیک چند پزشکی',
      text: 'چند پزشک با تخصص‌های مختلف. بیمار اول پزشک را انتخاب می‌کند، بعد زمان را.'
    },
    {
      value: 'single_doctor',
      title: 'مطب تک‌پزشک',
      text: 'سایت شخصی یک پزشک با خدمات مختلف. بیمار اول خدمت را انتخاب می‌کند، بعد زمان را.'
    }
  ];

  constructor() {
    this.adminService.listDoctorsAdmin().subscribe((doctors) => {
      const active = doctors.filter((d) => d.user.is_active);
      this.doctors.set(active);
      if (this.primaryDoctorId() === null && active.length) {
        this.primaryDoctorId.set(active[0].id);
      }
    });
  }

  pickMode(mode: ClinicMode): void {
    this.mode.set(mode);
    // Suggest a practice name instead of the generic clinic default.
    const doctor = this.doctors().find((d) => d.id === this.primaryDoctorId());
    if (mode === 'single_doctor' && doctor && ['', 'کلینیک آنلاین'].includes(this.clinicName().trim())) {
      this.clinicName.set(`مطب ${doctor.user.full_name}`);
    }
  }

  save(): void {
    if (!this.clinicName().trim() || this.saving()) {
      return;
    }
    this.saving.set(true);
    this.adminService
      .updateSettings({
        mode: this.mode(),
        clinic_name: this.clinicName().trim(),
        tagline: this.tagline().trim() || null,
        about: this.about().trim() || null,
        address: this.address().trim() || null,
        city: this.city().trim() || null,
        phone: this.phone().trim() || null,
        primary_doctor_id: this.primaryDoctorId()
      })
      .subscribe({
        next: (settings) => {
          this.clinic.set(settings);
          this.saving.set(false);
          this.toastService.show('تنظیمات ذخیره شد و سایت به‌روز شد.', 'success');
        },
        error: () => {
          this.saving.set(false);
          this.toastService.show('ذخیره تنظیمات انجام نشد.', 'error');
        }
      });
  }
}
