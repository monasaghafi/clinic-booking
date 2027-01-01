import { FaNumberPipe } from '../fa-format';
import { Component, effect, inject, input, signal, untracked } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';

import { AdminService } from '../../services/admin.service';
import { DoctorsService } from '../../services/doctors.service';
import { Service, ServicePayload } from '../../models/models';
import { ToastService } from '../toast/toast.service';
import { IconComponent } from '../icon/icon.component';
import { ServiceIconComponent } from '../service-icon/service-icon.component';

interface ServiceForm {
  name: string;
  description: string;
  duration: number | null;
  price: number | null;
}

const EMPTY_FORM: ServiceForm = { name: '', description: '', duration: null, price: null };

/**
 * Add / edit / reorder / deactivate the services a doctor offers.
 * scope "admin" manages any doctor's services (doctorId required);
 * scope "me" is a doctor managing their own.
 */
@Component({
  selector: 'app-services-editor',
  standalone: true,
  imports: [FormsModule, FaNumberPipe, IconComponent, ServiceIconComponent],
  templateUrl: './services-editor.component.html',
  styleUrl: './services-editor.component.scss'
})
export class ServicesEditorComponent {
  private readonly adminService = inject(AdminService);
  private readonly doctorsService = inject(DoctorsService);
  private readonly toastService = inject(ToastService);

  readonly scope = input<'admin' | 'me'>('admin');
  readonly doctorId = input<number | null>(null);
  /** Shown as the default when a service leaves duration/price empty. */
  readonly defaultDuration = input<number>(30);
  readonly defaultPrice = input<number>(0);

  readonly services = signal<Service[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly form = signal<ServiceForm>({ ...EMPTY_FORM });
  readonly editingId = signal<number | null>(null);

  constructor() {
    effect(() => {
      const scope = this.scope();
      const doctorId = this.doctorId();
      untracked(() => this.load(scope, doctorId));
    });
  }

  private load(scope: 'admin' | 'me', doctorId: number | null): void {
    if (scope === 'admin' && !doctorId) {
      this.services.set([]);
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    const request = scope === 'me' ? this.doctorsService.listMyServices() : this.adminService.listServices(doctorId!);
    request.subscribe({
      next: (services) => {
        this.services.set(services);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  patchForm(change: Partial<ServiceForm>): void {
    this.form.update((form) => ({ ...form, ...change }));
  }

  startEdit(service: Service): void {
    this.editingId.set(service.id);
    this.form.set({
      name: service.name,
      description: service.description ?? '',
      duration: service.duration_minutes ?? null,
      price: service.price ?? null
    });
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM });
  }

  save(): void {
    const form = this.form();
    if (!form.name.trim() || this.saving()) {
      return;
    }
    const payload: ServicePayload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      duration_minutes: form.duration || null,
      price: form.price === null || (form.price as unknown) === '' ? null : Number(form.price)
    };
    const editingId = this.editingId();
    let request: Observable<Service>;
    if (editingId) {
      request = this.scope() === 'me'
        ? this.doctorsService.updateMyService(editingId, payload)
        : this.adminService.updateService(editingId, payload);
    } else {
      payload.sort_order = this.services().length;
      request = this.scope() === 'me'
        ? this.doctorsService.addMyService(payload)
        : this.adminService.createService({ ...payload, name: payload.name!, doctor_id: this.doctorId()! });
    }

    this.saving.set(true);
    request.subscribe({
      next: (saved) => {
        this.services.update((list) =>
          editingId ? list.map((s) => (s.id === saved.id ? saved : s)) : [...list, saved]
        );
        this.saving.set(false);
        this.cancelEdit();
        this.toastService.show(editingId ? 'خدمت ویرایش شد.' : 'خدمت اضافه شد.', 'success');
      },
      error: () => {
        this.saving.set(false);
        this.toastService.show('ذخیره خدمت انجام نشد. مقادیر را بررسی کنید.', 'error');
      }
    });
  }

  toggleActive(service: Service): void {
    this.update(service, { is_active: !service.is_active });
  }

  move(service: Service, step: -1 | 1): void {
    const list = [...this.services()];
    const index = list.findIndex((s) => s.id === service.id);
    const other = list[index + step];
    if (!other) {
      return;
    }
    [list[index], list[index + step]] = [other, service];
    this.services.set(list);
    // Persist the new order for the two swapped services.
    list.forEach((s, order) => {
      if (s.sort_order !== order) {
        this.update(s, { sort_order: order }, false);
      }
    });
  }

  remove(service: Service): void {
    const request = this.scope() === 'me'
      ? this.doctorsService.deleteMyService(service.id)
      : this.adminService.deleteService(service.id);
    request.subscribe({
      next: () => {
        // A service that was already booked is only deactivated by the API.
        this.load(this.scope(), this.doctorId());
        this.toastService.show('خدمت حذف شد.', 'success');
      },
      error: () => this.toastService.show('حذف خدمت انجام نشد.', 'error')
    });
  }

  private update(service: Service, payload: ServicePayload, notify = true): void {
    const request = this.scope() === 'me'
      ? this.doctorsService.updateMyService(service.id, payload)
      : this.adminService.updateService(service.id, payload);
    request.subscribe({
      next: (saved) => {
        this.services.update((list) => list.map((s) => (s.id === saved.id ? saved : s)));
        if (notify) {
          this.toastService.show('تغییرات ذخیره شد.', 'success');
        }
      },
      error: () => this.toastService.show('ذخیره تغییرات انجام نشد.', 'error')
    });
  }
}
