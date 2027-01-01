import { Component, computed, input } from '@angular/core';

import { IconComponent, IconName } from '../icon/icon.component';

export type Tone = 'lapis' | 'firuzeh' | 'rose' | 'saffron' | 'pesteh' | 'violet';

// First match wins: Persian and English keywords found in a service name.
const KEYWORDS: [IconName, RegExp][] = [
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
  ['brain', /مغز|اعصاب|روان|neuro|brain/i],
  ['bone', /استخوان|ارتوپد|مفصل|ortho|bone/i],
  ['ear', /گوش|حلق|بینی|ent\b/i],
  ['heart', /قلب|heart|cardio/i]
];

// Each field keeps one of the seven tile colours wherever it appears.
const TONES: Partial<Record<IconName, Tone>> = {
  heart: 'rose', echo: 'rose', ecg: 'rose', holter: 'rose', exercise: 'rose',
  skin: 'violet', laser: 'violet', injection: 'violet', hair: 'violet',
  child: 'saffron', tooth: 'saffron',
  eye: 'firuzeh', ear: 'firuzeh',
  lab: 'pesteh', bone: 'pesteh',
  brain: 'lapis'
};

/** Icon for a service or specialty, picked from words in its name. */
export function serviceIcon(name: string): IconName {
  return KEYWORDS.find(([, pattern]) => pattern.test(name))?.[0] ?? 'doctors';
}

export function serviceTone(name: string): Tone {
  return TONES[serviceIcon(name)] ?? 'lapis';
}

/** The icon on its star tile. */
@Component({
  selector: 'app-service-icon',
  standalone: true,
  imports: [IconComponent],
  template: `<span class="tile" [class]="'tone-' + tone()" [style.width.px]="size()" [style.height.px]="size()">
    <app-icon [name]="kind()" [size]="size() * 0.46" />
  </span>`,
  styles: [
    `
      @use 'mixins' as *;

      :host {
        display: inline-flex;
        flex: none;
      }

      .tile {
        @include star-icon;
      }
    `
  ]
})
export class ServiceIconComponent {
  readonly name = input.required<string>();
  readonly size = input<number>(48);

  readonly kind = computed(() => serviceIcon(this.name()));
  readonly tone = computed(() => serviceTone(this.name()));
}
