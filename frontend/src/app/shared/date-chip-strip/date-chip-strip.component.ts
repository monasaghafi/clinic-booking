import { Component, input, output } from '@angular/core';

export interface DateChip {
  iso: string; // 'YYYY-MM-DD'
  dow: string; // short weekday label
  day: number;
}

@Component({
  selector: 'app-date-chip-strip',
  standalone: true,
  templateUrl: './date-chip-strip.component.html',
  styleUrl: './date-chip-strip.component.scss'
})
export class DateChipStripComponent {
  readonly dates = input.required<DateChip[]>();
  readonly selected = input<string | null>(null);
  readonly selectedChange = output<string>();
}
