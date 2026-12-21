import { Routes } from '@angular/router';

export const adminRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./shell/admin-shell.component').then((m) => m.AdminShellComponent),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./dashboard/admin-dashboard.component').then((m) => m.AdminDashboardComponent)
      },
      {
        path: 'specialties',
        loadComponent: () =>
          import('./specialties/admin-specialties.component').then((m) => m.AdminSpecialtiesComponent)
      },
      {
        path: 'doctors',
        loadComponent: () =>
          import('./doctors/admin-doctors.component').then((m) => m.AdminDoctorsComponent)
      },
      {
        path: 'services',
        loadComponent: () =>
          import('./services/admin-services.component').then((m) => m.AdminServicesComponent)
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./settings/admin-settings.component').then((m) => m.AdminSettingsComponent)
      },
      {
        path: 'appointments',
        loadComponent: () =>
          import('./appointments/admin-appointments.component').then((m) => m.AdminAppointmentsComponent)
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./profile/admin-profile.component').then((m) => m.AdminProfileComponent)
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import('../shared/notifications-page/notifications-page.component').then(
            (m) => m.NotificationsPageComponent
          )
      }
    ]
  }
];
