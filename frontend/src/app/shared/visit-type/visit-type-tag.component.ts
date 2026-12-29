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
      :host {
        display: inline-flex;
      }
      .vt {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 3px 10px;
        border-radius: 6px;
        border: 1px solid #e1e4f3;
        background: #fff;
        color: #363d63;
        font-size: 12px;
        font-weight: 600;
        white-space: nowrap;
      }
      .vt.online {
        border-color: #c5cff8;
        background: #e9edfd;
        color: #2441c0;
      }
    `
  ]
})
export class VisitTypeTagComponent {
  readonly type = input<VisitType | null | undefined>('in_person');
  readonly online = computed(() => this.type() === 'online');
  readonly label = computed(() => visitTypeLabel(this.type()));
}
