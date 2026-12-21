import { Component, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { IconComponent, IconName } from '../icon/icon.component';
import { ClinicSettingsService } from '../../services/clinic-settings.service';

export interface RailNavItem {
  label: string;
  icon: IconName;
  route: string[];
}

@Component({
  selector: 'app-rail-nav',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, IconComponent],
  templateUrl: './rail-nav.component.html',
  styleUrl: './rail-nav.component.scss'
})
export class RailNavComponent {
  readonly clinic = inject(ClinicSettingsService);
  readonly items = input.required<RailNavItem[]>();
  readonly logout = output<void>();
}
