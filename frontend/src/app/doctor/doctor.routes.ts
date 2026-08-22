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
        path: 'profile',
        loadComponent: () => import('./profile/doctor-profile.component').then((m) => m.DoctorProfileComponent)
      }
    ]
  }
];
