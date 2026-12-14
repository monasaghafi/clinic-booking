import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-avatar-circle',
  standalone: true,
  template: `<div
    class="avatar-circle"
    [style.width.px]="size()"
    [style.height.px]="size()"
    [style.font-size.px]="size() / 2.3"
  >{{ initials() }}</div>`,
  styles: [
    `
      @use 'mixins' as *;

      .avatar-circle {
        @include avatar-circle;
        flex-shrink: 0;
      }
    `
  ]
})
export class AvatarCircleComponent {
  readonly name = input.required<string>();
  readonly size = input<number>(46);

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
