import { Component, input } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';

@Component({
  selector: 'app-ticket-card',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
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
  readonly paid = input.required<boolean>();
  readonly code = input.required<string>();
}
