import { FaDatePipe } from '../../shared/fa-format';
import { Component, inject, signal } from '@angular/core';


import { MedicalRecordsService } from '../../services/medical-records.service';
import { MedicalRecord } from '../../models/models';

@Component({
  selector: 'app-medical-records-list',
  standalone: true,
  imports: [FaDatePipe],
  templateUrl: './medical-records-list.component.html',
  styleUrl: './medical-records-list.component.scss'
})
export class MedicalRecordsListComponent {
  private readonly medicalRecordsService = inject(MedicalRecordsService);

  readonly loading = signal(true);
  readonly records = signal<MedicalRecord[]>([]);

  constructor() {
    this.medicalRecordsService.myRecords().subscribe((records) => {
      this.records.set(records);
      this.loading.set(false);
    });
  }
}
