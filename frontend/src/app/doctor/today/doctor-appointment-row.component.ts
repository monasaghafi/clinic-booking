import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';

import { Appointment } from '../../models/models';
import { StatusTagComponent } from '../../shared/status-tag/status-tag.component';

@Component({
  selector: 'app-doctor-appointment-row',
  standalone: true,
  imports: [DatePipe, StatusTagComponent],
  templateUrl: './doctor-appointment-row.component.html',
  styleUrl: './doctor-appointment-row.component.scss'
})
export class DoctorAppointmentRowComponent {
  readonly appointment = input.required<Appointment>();

  readonly startCall = output<void>();
  readonly openRecord = output<void>();
  readonly confirm = output<void>();
  readonly complete = output<void>();
  readonly cancel = output<void>();
}
