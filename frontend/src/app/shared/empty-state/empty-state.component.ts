import { Component, input } from '@angular/core';

import { IconComponent, IconName } from '../icon/icon.component';

/** What a list shows when it has nothing yet: what is missing and what to do. */
@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [IconComponent],
  template: `
    <span class="mark"><app-icon [name]="icon()" [size]="30" /></span>
    <strong>{{ title() }}</strong>
    @if (text()) {
      <p>{{ text() }}</p>
    }
    <ng-content />
  `,
  styleUrl: './empty-state.component.scss'
})
export class EmptyStateComponent {
  readonly icon = input<IconName>('inbox');
  readonly title = input.required<string>();
  readonly text = input<string>('');
}
