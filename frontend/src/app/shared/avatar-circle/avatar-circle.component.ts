import { Component, computed, input, signal } from '@angular/core';

@Component({
  selector: 'app-avatar-circle',
  standalone: true,
  template: `@if (src() && !broken()) {
      <img
        class="avatar-photo"
        [src]="src()"
        [alt]="name()"
        [style.width.px]="size()"
        [style.height.px]="size()"
        (error)="broken.set(true)"
      />
    } @else {
      <div
        class="avatar-circle"
        [style.width.px]="size()"
        [style.height.px]="size()"
        [style.font-size.px]="size() / 2.3"
      >{{ initials() }}</div>
    }`,
  styles: [
    `
      @use 'mixins' as *;

      :host {
        display: inline-flex;
        flex-shrink: 0;
      }

      .avatar-circle {
        @include avatar-circle;
        flex-shrink: 0;
      }

      .avatar-photo {
        display: block;
        flex-shrink: 0;
        border-radius: 50%;
        object-fit: cover;
        background: #e9edf6;
      }
    `
  ]
})
export class AvatarCircleComponent {
  readonly name = input.required<string>();
  readonly size = input<number>(46);
  /** Photo URL (or data: URL); falls back to the initials if missing or broken. */
  readonly src = input<string | null | undefined>(null);
  readonly broken = signal(false);

  readonly initials = computed(() => {
    // Titles like "دکتر" / "Dr." are not part of the initials.
    const parts = this.name()
      .trim()
      .split(/\s+/)
      .filter((part) => part && !/^(دکتر|dr\.?)$/i.test(part));
    if (parts.length === 0) return '';
    if (parts.length === 1) return parts[0].slice(0, 2);
    return `${parts[0][0]}${parts[1][0]}`;
  });
}
