import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AdminService } from '../../services/admin.service';
import { ToastService } from '../../shared/toast/toast.service';
import { Specialty } from '../../models/models';
import { IconComponent } from '../../shared/icon/icon.component';
import { ServiceIconComponent } from '../../shared/service-icon/service-icon.component';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';

@Component({
  selector: 'app-admin-specialties',
  standalone: true,
  imports: [FormsModule, IconComponent, ServiceIconComponent, EmptyStateComponent],
  templateUrl: './admin-specialties.component.html',
  styleUrl: './admin-specialties.component.scss'
})
export class AdminSpecialtiesComponent {
  private readonly adminService = inject(AdminService);
  private readonly toastService = inject(ToastService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly specialties = signal<Specialty[]>([]);

  readonly name = signal('');
  readonly description = signal('');

  readonly editingId = signal<number | null>(null);
  readonly editName = signal('');
  readonly editDescription = signal('');
  readonly savingEdit = signal(false);

  readonly confirmingDeleteId = signal<number | null>(null);
  readonly deletingId = signal<number | null>(null);

  constructor() {
    this.refresh();
  }

  create(): void {
    if (!this.name().trim()) {
      return;
    }

    this.saving.set(true);
    this.adminService
      .createSpecialty({ name: this.name().trim(), description: this.description().trim() || undefined })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.name.set('');
          this.description.set('');
          this.toastService.show('تخصص جدید ثبت شد.');
          this.refresh();
        },
        error: (err) => {
          this.saving.set(false);
          this.toastService.show(err?.error?.detail ?? 'ثبت تخصص با خطا مواجه شد.', 'error');
        }
      });
  }

  startEdit(specialty: Specialty): void {
    this.editingId.set(specialty.id);
    this.editName.set(specialty.name);
    this.editDescription.set(specialty.description ?? '');
  }

  cancelEdit(): void {
    this.editingId.set(null);
  }

  saveEdit(specialtyId: number): void {
    this.savingEdit.set(true);
    this.adminService
      .updateSpecialty(specialtyId, {
        name: this.editName().trim(),
        description: this.editDescription().trim()
      })
      .subscribe({
        next: () => {
          this.savingEdit.set(false);
          this.editingId.set(null);
          this.toastService.show('تخصص ویرایش شد.');
          this.refresh();
        },
        error: (err) => {
          this.savingEdit.set(false);
          this.toastService.show(err?.error?.detail ?? 'ویرایش تخصص با خطا مواجه شد.', 'error');
        }
      });
  }

  confirmDelete(specialtyId: number): void {
    this.confirmingDeleteId.set(specialtyId);
  }

  cancelDelete(): void {
    this.confirmingDeleteId.set(null);
  }

  deleteSpecialty(specialtyId: number): void {
    this.deletingId.set(specialtyId);
    this.adminService.deleteSpecialty(specialtyId).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.confirmingDeleteId.set(null);
        this.toastService.show('تخصص حذف شد.');
        this.refresh();
      },
      error: (err) => {
        this.deletingId.set(null);
        this.confirmingDeleteId.set(null);
        this.toastService.show(err?.error?.detail ?? 'حذف تخصص با خطا مواجه شد.', 'error');
      }
    });
  }

  private refresh(): void {
    this.loading.set(true);
    this.adminService.listSpecialties().subscribe({
      next: (specialties) => {
        this.specialties.set(specialties);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }
}
