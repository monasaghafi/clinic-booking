import { FaDatePipe } from '../fa-format';
import { Component, ElementRef, HostListener, inject, signal } from '@angular/core';

import { Router } from '@angular/router';

import { NotificationsService } from '../../services/notifications.service';
import { Notification } from '../../models/models';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [IconComponent, FaDatePipe],
  templateUrl: './notification-bell.component.html',
  styleUrl: './notification-bell.component.scss'
})
export class NotificationBellComponent {
  private readonly notificationsService = inject(NotificationsService);
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private readonly router = inject(Router);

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

  viewAll(): void {
    this.open.set(false);
    // The first URL segment is the role (patient/doctor/admin) — each has
    // its own 'notifications' route pointing at the same shared page.
    const roleBase = this.router.url.split('/')[1];
    this.router.navigate(['/', roleBase, 'notifications']);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }
}
