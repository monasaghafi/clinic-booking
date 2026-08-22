import { Component, input, output } from '@angular/core';

export interface PillOption<T> {
  label: string;
  value: T;
}

@Component({
  selector: 'app-pill-toggle',
  standalone: true,
  templateUrl: './pill-toggle.component.html',
  styleUrl: './pill-toggle.component.scss'
})
export class PillToggleComponent<T> {
  readonly options = input.required<PillOption<T>[]>();
  readonly selected = input<T | null>(null);
  readonly selectedChange = output<T>();
}
