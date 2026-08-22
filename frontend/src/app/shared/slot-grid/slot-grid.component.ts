import { Component, input, output } from '@angular/core';

import { AvailableSlot } from '../../models/models';

@Component({
  selector: 'app-slot-grid',
  standalone: true,
  templateUrl: './slot-grid.component.html',
  styleUrl: './slot-grid.component.scss'
})
export class SlotGridComponent {
  readonly slots = input.required<AvailableSlot[]>();
  readonly selected = input<AvailableSlot | null>(null);
  readonly selectedChange = output<AvailableSlot>();

  timeLabel(iso: string): string {
    const date = new Date(iso);
    return date.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  }
}
