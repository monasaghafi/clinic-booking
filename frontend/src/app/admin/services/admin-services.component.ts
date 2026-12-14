import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AdminService } from '../../services/admin.service';
import { ClinicSettingsService } from '../../services/clinic-settings.service';
import { Doctor } from '../../models/models';
import { ServicesEditorComponent } from '../../shared/services-editor/services-editor.component';

@Component({
  selector: 'app-admin-services',
  standalone: true,
  imports: [FormsModule, ServicesEditorComponent],
  templateUrl: './admin-services.component.html',
  styleUrl: './admin-services.component.scss'
})
export class AdminServicesComponent {
  private readonly adminService = inject(AdminService);
  readonly clinic = inject(ClinicSettingsService);

  readonly doctors = signal<Doctor[]>([]);
  readonly doctorId = signal<number | null>(null);
  readonly doctor = computed(() => this.doctors().find((d) => d.id === this.doctorId()) ?? null);

  constructor() {
    this.adminService.listDoctorsAdmin().subscribe((doctors) => {
      this.doctors.set(doctors);
      // Single-doctor site: start on that doctor; otherwise the first one.
      const preferred = this.clinic.primaryDoctor()?.id;
      this.doctorId.set(doctors.find((d) => d.id === preferred)?.id ?? doctors[0]?.id ?? null);
    });
  }
}
