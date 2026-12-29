import { FaDatePipe } from '../fa-format';
import { Component, inject, signal } from '@angular/core';


import { NotificationsService } from '../../services/notifications.service';
import { Notification } from '../../models/models';
import { StatusTagComponent } from '../status-tag/status-tag.component';
import { IconComponent } from '../icon/icon.component';
import { EmptyStateComponent } from '../empty-state/empty-state.component';

@Component({
  selector: 'app-notifications-page',
  standalone: true,
  imports: [StatusTagComponent, FaDatePipe, IconComponent, EmptyStateComponent],
  templateUrl: './notifications-page.component.html',
  styleUrl: './notifications-page.component.scss'
})
export class NotificationsPageComponent {
  private readonly notificationsService = inject(NotificationsService);

  readonly loading = signal(true);
  readonly notifications = signal<Notification[]>([]);

  constructor() {
    this.notificationsService.myNotifications().subscribe((notifications) => {
      this.notifications.set(notifications);
      this.loading.set(false);
    });
  }
}
