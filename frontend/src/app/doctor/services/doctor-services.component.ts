import { Component, inject, signal } from '@angular/core';

import { AuthService } from '../../services/auth.service';
import { DoctorsService } from '../../services/doctors.service';
import { Doctor } from '../../models/models';
import { ServicesEditorComponent } from '../../shared/services-editor/services-editor.component';

@Component({
  selector: 'app-doctor-services',
  standalone: true,
  imports: [ServicesEditorComponent],
  template: `
    <div class="topline">
      <span class="eyebrow">پنل پزشک</span>
      <h2>خدمات من</h2>
      <p class="text-muted">
        خدماتی که بیماران می‌توانند جداگانه رزرو کنند، هر کدام با مدت و هزینه خودش.
      </p>
    </div>
    <div class="card">
      <app-services-editor
        scope="me"
        [defaultDuration]="doctor()?.visit_duration_minutes ?? 30"
        [defaultPrice]="doctor()?.visit_price ?? 0"
      />
    </div>
  `,
  styles: [
    `
      @use 'variables' as *;
      @use 'mixins' as *;

      .topline {
        margin-bottom: $space-6;
        display: flex;
        flex-direction: column;
        gap: $space-1;

        h2 {
          font-size: $fs-2xl;
        }
      }

      .card {
        @include card;
      }
    `
  ]
})
export class DoctorServicesComponent {
  private readonly authService = inject(AuthService);
  readonly doctor = signal<Doctor | null>(null);

  constructor() {
    inject(DoctorsService)
      .listDoctors()
      .subscribe((doctors) =>
        this.doctor.set(doctors.find((d) => d.user.id === this.authService.currentUser()?.id) ?? null)
      );
  }
}
