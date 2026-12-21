import { Component, computed, input } from '@angular/core';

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
  template: `<span class="vt" [class.online]="online()">
    <span class="vt-dot" aria-hidden="true"></span>{{ label() }}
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
        border-radius: 999px;
        border: 1px solid #d9dde5;
        background: #f4f5f7;
        color: #3a4049;
        font-size: 12px;
        font-weight: 600;
        white-space: nowrap;
      }
      .vt-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #6a707a;
      }
      .vt.online {
        border-color: #d9d0f6;
        background: #efeafc;
        color: #5532b0;
      }
      .vt.online .vt-dot {
        background: #6741c9;
      }
    `
  ]
})
export class VisitTypeTagComponent {
  readonly type = input<VisitType | null | undefined>('in_person');
  readonly online = computed(() => this.type() === 'online');
  readonly label = computed(() => visitTypeLabel(this.type()));
}
