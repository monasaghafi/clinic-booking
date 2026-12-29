import { FaDatePipe } from '../../shared/fa-format';
import { Component, OnInit, inject, input, output, signal } from '@angular/core';

import { FormsModule } from '@angular/forms';

import { MedicalRecordsService } from '../../services/medical-records.service';
import { MedicalRecord, RecordVisibility } from '../../models/models';
import { ModalComponent } from '../../shared/modal/modal.component';
import { ToastService } from '../../shared/toast/toast.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';

@Component({
  selector: 'app-patient-record-modal',
  standalone: true,
  imports: [ModalComponent, FormsModule, FaDatePipe, IconComponent, EmptyStateComponent],
  templateUrl: './patient-record-modal.component.html',
  styleUrl: './patient-record-modal.component.scss'
})
export class PatientRecordModalComponent implements OnInit {
  private readonly medicalRecordsService = inject(MedicalRecordsService);
  private readonly toastService = inject(ToastService);

  readonly patientId = input.required<number>();
  readonly patientName = input.required<string>();
  readonly appointmentId = input<number | null>(null);
  readonly closed = output<void>();

  readonly loading = signal(true);
  readonly records = signal<MedicalRecord[]>([]);
  readonly saving = signal(false);

  readonly diagnosis = signal('');
  readonly notes = signal('');
  readonly prescription = signal('');
  readonly visibility = signal<RecordVisibility>('visible_to_patient');

  ngOnInit(): void {
    this.loadHistory();
  }

  private loadHistory(): void {
    this.medicalRecordsService.patientHistory(this.patientId()).subscribe((records) => {
      this.records.set(records);
      this.loading.set(false);
    });
  }

  submit(): void {
    if (!this.diagnosis() && !this.notes() && !this.prescription()) {
      return;
    }

    this.saving.set(true);
    this.medicalRecordsService
      .createRecord({
        patient_id: this.patientId(),
        appointment_id: this.appointmentId() ?? undefined,
        diagnosis: this.diagnosis() || undefined,
        notes: this.notes() || undefined,
        prescription: this.prescription() || undefined,
        visibility: this.visibility()
      })
      .subscribe({
        next: () => {
          this.diagnosis.set('');
          this.notes.set('');
          this.prescription.set('');
          this.visibility.set('visible_to_patient');
          this.saving.set(false);
          this.toastService.show('رکورد پزشکی ثبت شد.');
          this.loadHistory();
        },
        error: () => {
          this.saving.set(false);
          this.toastService.show('ثبت رکورد با خطا مواجه شد.', 'error');
        }
      });
  }
}
