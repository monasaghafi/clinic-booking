import { FaNumberPipe, FaDatePipe } from '../fa-format';
import { Component, input } from '@angular/core';
import { IconComponent } from '../icon/icon.component';


@Component({
  selector: 'app-ticket-card',
  standalone: true,
  imports: [FaNumberPipe, FaDatePipe, IconComponent],
  templateUrl: './ticket-card.component.html',
  styleUrl: './ticket-card.component.scss'
})
export class TicketCardComponent {
  readonly doctorName = input.required<string>();
  readonly specialtyName = input.required<string>();
  /** Label for specialtyName: "تخصص", or "خدمت" when it holds a booked service. */
  readonly detailLabel = input<string>('تخصص');
  readonly scheduledAt = input.required<string>();
  readonly price = input.required<number>();
  readonly visitTypeName = input<string | null>(null);
  readonly paid = input.required<boolean>();
  readonly code = input.required<string>();
}
