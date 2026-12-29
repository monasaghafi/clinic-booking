import { Component, computed, input } from '@angular/core';

import { ICONS, IconName } from './icons';

export type { IconName } from './icons';

/** One icon family for the whole app: rounded 1.75 lines over a soft tint. */
@Component({
  selector: 'app-icon',
  standalone: true,
  template: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    @if (icon()[1]) {
      <path class="tint" [attr.d]="icon()[0][tintIndex()]" stroke="none" fill="currentColor" />
    }
    @for (d of icon()[0]; track $index) {
      <path [attr.d]="d" />
    }
  </svg>`,
  styles: [
    `
      :host {
        display: inline-flex;
        flex: none;
      }

      svg {
        width: 100%;
        height: 100%;
      }

      .tint {
        opacity: 0.16;
      }
    `
  ],
  host: {
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    'aria-hidden': 'true'
  }
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input<number>(22);

  readonly icon = computed(() => ICONS[this.name()] as [string[], boolean]);
  /** The tint fills the longest outline, which is the body of the icon. */
  readonly tintIndex = computed(() => {
    const paths = this.icon()[0];
    return paths.reduce((best, d, i) => (d.length > paths[best].length ? i : best), 0);
  });
}
