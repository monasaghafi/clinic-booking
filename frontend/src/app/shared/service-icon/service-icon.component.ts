import { Component, computed, input } from '@angular/core';

type Kind =
  | 'heart' | 'echo' | 'ecg' | 'exercise' | 'holter' | 'skin' | 'laser'
  | 'injection' | 'hair' | 'eye' | 'child' | 'lab' | 'tooth' | 'visit';

// First match wins: Persian and English keywords found in a service name.
const KEYWORDS: [Kind, RegExp][] = [
  ['echo', /اکو|سونو|echo|ultra/i],
  ['ecg', /نوار|ecg|ekg/i],
  ['exercise', /ورزش|exercise|stress/i],
  ['holter', /هولتر|holter|فشار|monitor/i],
  ['laser', /لیزر|laser/i],
  ['injection', /بوتاکس|تزریق|فیلر|واکسن|botox|filler|inject/i],
  ['hair', /مو\b|مو$|مزو|کاشت|hair|meso/i],
  ['skin', /پوست|جوش|skin|derma/i],
  ['eye', /چشم|عینک|بینایی|eye|vision/i],
  ['child', /کودک|اطفال|نوزاد|child|baby|pediatric/i],
  ['lab', /آزمایش|خون|lab|test/i],
  ['tooth', /دندان|tooth|dental/i],
  ['heart', /قلب|heart|cardio/i]
];

/** A line icon that fits a service, picked from words in its name. */
@Component({
  selector: 'app-service-icon',
  standalone: true,
  template: `
    <span class="tile" [style.width.px]="size()" [style.height.px]="size()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        @switch (kind()) {
          @case ('heart') { <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /> }
          @case ('echo') { <path d="M12 4v4M6.5 8.5l2 2M17.5 8.5l-2 2" /><path d="M5 20a7 7 0 0 1 14 0" /><path d="M8.5 20a3.5 3.5 0 0 1 7 0" /> }
          @case ('ecg') { <rect x="3" y="5" width="18" height="14" rx="2" /><path d="M6 13h3l1.5-3 2.5 6 1.5-3H18" /> }
          @case ('exercise') { <circle cx="14" cy="4.5" r="1.8" /><path d="M9 21l3-6 3 2v4M7 12l3-3h4l2 3h3M12 9l-1.5 4.5" /> }
          @case ('holter') { <rect x="6" y="3" width="12" height="18" rx="3" /><path d="M9 11h1.5l1-2 1.5 4 1-2H15" /><path d="M10 17h4" /> }
          @case ('skin') { <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" /><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" /> }
          @case ('laser') { <path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.5 2.5M16.5 16.5 19 19M5 19l2.5-2.5M16.5 7.5 19 5" /><circle cx="12" cy="12" r="3" /> }
          @case ('injection') { <path d="M18 3l3 3M16.5 4.5l3 3M19 6l-9.5 9.5-3-3L16 3" /><path d="M8 11l1.5 1.5M10.5 8.5 12 10M6.5 15.5 3 19l2 2 3.5-3.5" /> }
          @case ('hair') { <path d="M7 21c-1-5 0-9 2-12M12 21c-.5-6 .5-10 2-13M17 21c0-5-1-8-3-11" /><path d="M5 9c2-4 5-6 9-6 3 0 5 1.5 6 4" /> }
          @case ('eye') { <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /> }
          @case ('child') { <circle cx="12" cy="12" r="8" /><path d="M9 10h.01M15 10h.01M9 14.5c1.5 1.5 4.5 1.5 6 0" /><path d="M10 4.5c0 1.4.9 2.5 2 2.5" /> }
          @case ('lab') { <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3" /><path d="M7.5 15h9" /> }
          @case ('tooth') { <path d="M7 3c-2.5 0-4 2-4 4.5 0 3 1.5 4.5 2 7S6 21 8 21c1.5 0 1.5-4 4-4s2.5 4 4 4c2 0 2.5-4 3-6.5s2-4 2-7C21 5 19.5 3 17 3c-2 0-3 1-5 1S9 3 7 3z" /> }
          @default { <path d="M6 3v6a4 4 0 0 0 8 0V3" /><path d="M10 13v3a5 5 0 0 0 10 0v-2" /><circle cx="20" cy="12" r="2" /> }
        }
      </svg>
    </span>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
      }

      .tile {
        display: grid;
        place-items: center;
        border-radius: 14px;
        color: #0b6e79;
        background: linear-gradient(135deg, #e6f3f4, #d2ecee);
      }

      svg {
        width: 52%;
        height: 52%;
      }
    `
  ]
})
export class ServiceIconComponent {
  readonly name = input.required<string>();
  readonly size = input<number>(44);

  readonly kind = computed<Kind>(() => KEYWORDS.find(([, pattern]) => pattern.test(this.name()))?.[0] ?? 'visit');
}
