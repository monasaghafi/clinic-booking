import { Component, input } from '@angular/core';

export type IconName =
  | 'doctors'
  | 'appointments'
  | 'records'
  | 'profile'
  | 'logout'
  | 'bell'
  | 'chart'
  | 'plus'
  | 'clock'
  | 'tag'
  | 'today'
  | 'settings'
  | 'services'
  | 'phone'
  | 'pin'
  | 'check'
  | 'wallet'
  | 'users'
  | 'arrow';

@Component({
  selector: 'app-icon',
  standalone: true,
  templateUrl: './icon.component.html',
  styles: [
    `
      :host {
        display: inline-flex;
      }

      svg {
        width: 100%;
        height: 100%;
      }
    `
  ],
  host: {
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()'
  }
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input<number>(22);
}
