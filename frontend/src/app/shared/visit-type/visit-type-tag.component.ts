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
        border-radius: 6px;
        border: 1px solid #d5dde6;
        background: #fff;
        color: #34415b;
        font-size: 12px;
        font-weight: 600;
        white-space: nowrap;
      }
      .vt-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #5c6880;
      }
      .vt.online {
        border-color: #c9d6f5;
        background: #e8eefb;
        color: #1d3f9e;
      }
      .vt.online .vt-dot {
        background: #1d3f9e;
      }
    `
  ]
})
export class VisitTypeTagComponent {
  readonly type = input<VisitType | null | undefined>('in_person');
  readonly online = computed(() => this.type() === 'online');
  readonly label = computed(() => visitTypeLabel(this.type()));
}
