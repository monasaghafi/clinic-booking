import { Routes } from '@angular/router';

export const doctorRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./shell/doctor-shell.component').then((m) => m.DoctorShellComponent),
    children: [
      { path: '', redirectTo: 'today', pathMatch: 'full' },
      {
        path: 'today',
        loadComponent: () => import('./today/doctor-today.component').then((m) => m.DoctorTodayComponent)
      },
      {
        path: 'appointments',
        loadComponent: () =>
          import('./appointments/doctor-appointments.component').then((m) => m.DoctorAppointmentsComponent)
      },
      {
        path: 'services',
        loadComponent: () => import('./services/doctor-services.component').then((m) => m.DoctorServicesComponent)
      },
      {
        path: 'profile',
        loadComponent: () => import('./profile/doctor-profile.component').then((m) => m.DoctorProfileComponent)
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
