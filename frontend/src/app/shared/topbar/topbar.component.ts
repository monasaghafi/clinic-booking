import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { FaDatePipe } from '../fa-format';
import { AvatarCircleComponent } from '../avatar-circle/avatar-circle.component';
import { NotificationBellComponent } from '../notification-bell/notification-bell.component';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [FaDatePipe, AvatarCircleComponent, NotificationBellComponent],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.scss'
})
export class TopbarComponent {
  private readonly router = inject(Router);
  readonly authService = inject(AuthService);

  readonly today = new Date();

  readonly crumb = input.required<string>();
  readonly profileRoute = input.required<string[]>();

  goToProfile(): void {
    this.router.navigate(this.profileRoute());
  }
}
