import { Component, computed, input } from '@angular/core';

import { IconComponent } from '../icon/icon.component';
import { VisitType } from '../../models/models';

export const VISIT_TYPE_LABEL: Record<VisitType, string> = {
  in_person: 'حضوری',
  online: 'آنلاین'
};

export function visitTypeLabel(type: VisitType | null | undefined): string {
  return VISIT_TYPE_LABEL[type ?? 'in_person'];
}

/** Small tag that says whether a visit is in person or a video call. */
@Component({
  selector: 'app-visit-type-tag',
  standalone: true,
  imports: [IconComponent],
  template: `<span class="vt" [class.online]="online()">
    <app-icon [name]="online() ? 'video' : 'clinic'" [size]="15" />{{ label() }}
  </span>`,
  styles: [
    `
      @use 'variables' as *;
      @use 'mixins' as *;

      :host {
        display: inline-flex;
      }
      .vt {
        @include status-tag($color-white, $color-body);
        box-shadow: inset 0 0 0 1px $color-line-strong;
      }
      .vt.online {
        box-shadow: none;
        background: $color-primary-tint;
        color: $color-pine;
      }
    `
  ]
})
export class VisitTypeTagComponent {
  readonly type = input<VisitType | null | undefined>('in_person');
  readonly online = computed(() => this.type() === 'online');
  readonly label = computed(() => visitTypeLabel(this.type()));
}
