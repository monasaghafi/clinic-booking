import { Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';

import { NotificationsService } from '../../services/notifications.service';
import { Notification } from '../../models/models';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [DatePipe, IconComponent],
  templateUrl: './notification-bell.component.html',
  styleUrl: './notification-bell.component.scss'
})
export class NotificationBellComponent {
  private readonly notificationsService = inject(NotificationsService);
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  readonly open = signal(false);
  readonly notifications = signal<Notification[]>([]);
  readonly loaded = signal(false);

  toggle(): void {
    this.open.update((open) => !open);
    if (this.open() && !this.loaded()) {
      this.notificationsService.myNotifications().subscribe((notifications) => {
        this.notifications.set(notifications);
        this.loaded.set(true);
      });
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }
}
