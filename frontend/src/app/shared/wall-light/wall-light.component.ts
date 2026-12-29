import { Component, DestroyRef, ElementRef, NgZone, afterNextRender, inject } from '@angular/core';

/**
 * The tile wall behind a lapis field, with light on it. A shaft of coloured
 * light, as through an orosi (stained-glass) window, crosses the wall once
 * when the page opens and comes to rest on the far side. After that, the
 * tiles near the pointer light up. The field needs `position: relative;
 * isolation: isolate` and the attribute `data-lit`.
 */
@Component({
  selector: 'app-wall-light',
  standalone: true,
  template: `<span class="tiles"></span><span class="shaft"></span><span class="near"></span>`,
  styleUrl: './wall-light.component.scss',
  host: { 'aria-hidden': 'true' }
})
export class WallLightComponent {
  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const zone = inject(NgZone);
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const field = host.closest<HTMLElement>('[data-lit]');
      if (!field || !matchMedia('(hover: hover)').matches) return;

      const move = (event: PointerEvent) => {
        const box = host.getBoundingClientRect();
        host.style.setProperty('--px', `${event.clientX - box.left}px`);
        host.style.setProperty('--py', `${event.clientY - box.top}px`);
        host.classList.add('on');
      };
      const leave = () => host.classList.remove('on');

      zone.runOutsideAngular(() => {
        field.addEventListener('pointermove', move, { passive: true });
        field.addEventListener('pointerleave', leave);
      });
      destroyRef.onDestroy(() => {
        field.removeEventListener('pointermove', move);
        field.removeEventListener('pointerleave', leave);
      });
    });
  }
}
