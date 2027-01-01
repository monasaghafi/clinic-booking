import { Component, computed, input } from '@angular/core';

import { IconComponent, IconName } from '../icon/icon.component';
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

const ICONS: Record<AnyStatus, IconName> = {
  pending: 'hourglass',
  confirmed: 'success',
  completed: 'check',
  cancelled: 'error',
  paid: 'success',
  failed: 'error',
  refunded: 'refund',
  sent: 'check'
};

@Component({
  selector: 'app-status-tag',
  standalone: true,
  imports: [IconComponent],
  template: `<span class="status-tag" [class]="variant()"><app-icon [name]="icon()" [size]="14" />{{ label() }}</span>`,
  styleUrl: './status-tag.component.scss'
})
export class StatusTagComponent {
  readonly status = input.required<AnyStatus>();

  readonly label = computed(() => LABELS[this.status()]);
  readonly icon = computed(() => ICONS[this.status()]);
  readonly variant = computed(() => VARIANTS[this.status()]);
}
