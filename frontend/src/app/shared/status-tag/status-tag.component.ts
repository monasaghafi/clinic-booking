import { Component, computed, input } from '@angular/core';

import { AppointmentStatus, PaymentStatus, NotificationStatus } from '../../models/models';

type AnyStatus = AppointmentStatus | PaymentStatus | NotificationStatus;

const LABELS: Record<AnyStatus, string> = {
  pending: 'در انتظار',
  confirmed: 'تایید شده',
  completed: 'انجام شده',
  cancelled: 'لغو شده',
  paid: 'پرداخت شده',
  failed: 'ناموفق',
  refunded: 'بازگشت وجه',
  sent: 'ارسال شد'
};

const VARIANTS: Record<AnyStatus, 'success' | 'pending' | 'neutral' | 'danger'> = {
  pending: 'pending',
  confirmed: 'success',
  completed: 'neutral',
  cancelled: 'danger',
  paid: 'success',
  failed: 'danger',
  refunded: 'neutral',
  sent: 'success'
};

@Component({
  selector: 'app-status-tag',
  standalone: true,
  template: `<span class="status-tag" [class]="variant()">{{ label() }}</span>`,
  styleUrl: './status-tag.component.scss'
})
export class StatusTagComponent {
  readonly status = input.required<AnyStatus>();

  readonly label = computed(() => LABELS[this.status()]);
  readonly variant = computed(() => VARIANTS[this.status()]);
}
