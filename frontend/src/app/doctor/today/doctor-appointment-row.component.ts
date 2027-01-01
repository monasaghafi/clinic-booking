import { VisitTypeTagComponent } from '../../shared/visit-type/visit-type-tag.component';
import { FaDatePipe, FaNumberPipe } from '../../shared/fa-format';
import { Component, input, output } from '@angular/core';


import { Appointment } from '../../models/models';
import { StatusTagComponent } from '../../shared/status-tag/status-tag.component';
import { IconComponent } from '../../shared/icon/icon.component';

@Component({
  selector: 'app-doctor-appointment-row',
  standalone: true,
  imports: [StatusTagComponent, FaDatePipe, FaNumberPipe, VisitTypeTagComponent, IconComponent],
  templateUrl: './doctor-appointment-row.component.html',
  styleUrl: './doctor-appointment-row.component.scss'
})
export class DoctorAppointmentRowComponent {
  readonly appointment = input.required<Appointment>();
  /** Under a heading that already names the day, the date is left out. */
  readonly timeOnly = input(false);

  readonly startCall = output<void>();
  readonly openRecord = output<void>();
  readonly confirm = output<void>();
  readonly complete = output<void>();
  readonly cancel = output<void>();
}
