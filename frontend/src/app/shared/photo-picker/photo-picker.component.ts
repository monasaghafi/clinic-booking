import { Component, input, output, signal } from '@angular/core';

import { AvatarCircleComponent } from '../avatar-circle/avatar-circle.component';

const OUTPUT_SIZE = 400; // px, square
const MAX_INPUT_BYTES = 15 * 1024 * 1024;

/**
 * Pick a photo from the device. The browser crops it to a square and shrinks
 * it to 400x400 JPEG before it is sent, so it stays small (a data: URL of
 * roughly 30-60 KB) and can be stored on the user like any other avatar_url.
 */
@Component({
  selector: 'app-photo-picker',
  standalone: true,
  imports: [AvatarCircleComponent],
  template: `
    <div class="picker">
      <app-avatar-circle [name]="name()" [src]="value()" [size]="size()" />
      <div class="actions">
        <label class="pick">
          {{ value() ? 'تغییر عکس' : 'انتخاب عکس' }}
          <input type="file" accept="image/png,image/jpeg,image/webp" (change)="onFile($event)" hidden />
        </label>
        @if (value()) {
          <button type="button" class="remove" (click)="changed.emit(null)">حذف عکس</button>
        }
      </div>
      @if (error()) {
        <span class="error">{{ error() }}</span>
      }
    </div>
  `,
  styles: [
    `
      .picker {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
      }
      .actions {
        display: flex;
        gap: 6px;
      }
      .pick,
      .remove {
        border: 1px solid #cbd5e1;
        background: #fff;
        border-radius: 10px;
        padding: 6px 12px;
        font: inherit;
        font-size: 12.5px;
        font-weight: 600;
        color: #0b6e79;
        cursor: pointer;
      }
      .remove {
        color: #be123c;
      }
      .error {
        color: #be123c;
        font-size: 12px;
      }
    `
  ]
})
export class PhotoPickerComponent {
  readonly name = input<string>('');
  readonly value = input<string | null | undefined>(null);
  readonly size = input<number>(96);
  /** A data: URL of the resized photo, or null when removed. */
  readonly changed = output<string | null>();
  readonly error = signal('');

  onFile(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) {
      return;
    }
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > MAX_INPUT_BYTES) {
      this.error.set('یک عکس JPG، PNG یا WebP کمتر از ۱۵ مگابایت انتخاب کنید.');
      return;
    }
    this.error.set('');
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      this.changed.emit(this.squareJpeg(image));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      this.error.set('این فایل قابل خواندن نیست.');
    };
    image.src = url;
  }

  private squareJpeg(image: HTMLImageElement): string {
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(OUTPUT_SIZE, side);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      canvas.width,
      canvas.height
    );
    return canvas.toDataURL('image/jpeg', 0.85);
  }
}
