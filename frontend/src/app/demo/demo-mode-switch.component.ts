import { Component, inject, signal } from '@angular/core';

import { ClinicSettingsService } from '../services/clinic-settings.service';
import { setDemoClinicMode } from './mock-backend.interceptor';

/** Demo build only: a floating switch to preview both site types. */
@Component({
  selector: 'app-demo-mode-switch',
  standalone: true,
  template: `
    <div class="switch" role="group" aria-label="نوع سایت در نسخه دمو">
      <span class="label">نوع سایت در دمو:</span>
      <button type="button" [class.on]="!clinic.isSingleDoctor()" [disabled]="busy()" (click)="pick('multi_doctor')">
        کلینیک چند پزشکی
      </button>
      <button type="button" [class.on]="clinic.isSingleDoctor()" [disabled]="busy()" (click)="pick('single_doctor')">
        مطب تک‌پزشک
      </button>
    </div>
  `,
  styles: [
    `
      @use 'variables' as *;
      @use 'mixins' as *;

      .switch {
        position: fixed;
        bottom: $space-4;
        left: 50%;
        transform: translateX(-50%);
        z-index: $z-dock;
        display: flex;
        align-items: center;
        gap: $space-1;
        padding: $space-1;
        border-radius: $radius-md;
        background: $color-pine-deep;
        box-shadow: $shadow-float;
        font-size: $fs-sm;
        white-space: nowrap;
      }
      .label {
        color: rgba(255, 255, 255, 0.72);
        padding: 0 $space-3;
      }
      button {
        border: 0;
        border-radius: $radius-sm;
        min-height: $control-sm;
        padding: 0 $space-4;
        font: inherit;
        font-weight: 600;
        color: rgba(255, 255, 255, 0.85);
        background: transparent;
        cursor: pointer;
      }
      button.on {
        background: $color-white;
        color: $color-pine;
      }
      @include mobile {
        .switch {
          bottom: 84px;
        }
        .label {
          display: none;
        }
      }
    `
  ]
})
export class DemoModeSwitchComponent {
  readonly clinic = inject(ClinicSettingsService);
  readonly busy = signal(false);

  pick(mode: 'multi_doctor' | 'single_doctor'): void {
    setDemoClinicMode(mode);
    this.busy.set(true);
    this.clinic.load().subscribe(() => {
      this.busy.set(false);
      window.scrollTo({ top: 0 });
    });
  }
}
