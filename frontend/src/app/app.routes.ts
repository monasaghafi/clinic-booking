import { Routes } from '@angular/router';

import { authGuard } from './guards/auth.guard';
import { roleGuard } from './guards/role.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'home' },
  {
    path: 'home',
    loadComponent: () => import('./home/home.component').then((m) => m.HomeComponent)
  },
  {
    path: 'doctors/:doctorId',
    loadComponent: () => import('./doctor-public/doctor-public.component').then((m) => m.DoctorPublicComponent)
  },
  {
    path: 'login',
    loadComponent: () => import('./auth/login/login.component').then((m) => m.LoginComponent)
  },
  {
    path: 'register',
    loadComponent: () => import('./auth/register/register.component').then((m) => m.RegisterComponent)
  },
  {
    path: 'patient',
    canActivate: [authGuard, roleGuard('patient')],
    loadChildren: () => import('./patient/patient.routes').then((m) => m.patientRoutes)
  },
  {
    path: 'doctor',
    canActivate: [authGuard, roleGuard('doctor')],
    loadChildren: () => import('./doctor/doctor.routes').then((m) => m.doctorRoutes)
  },
  {
    path: 'admin',
    canActivate: [authGuard, roleGuard('admin')],
    loadChildren: () => import('./admin/admin.routes').then((m) => m.adminRoutes)
  },
  {
    path: 'call/:appointmentId',
    canActivate: [authGuard],
    loadComponent: () => import('./shared/video-call/video-call.component').then((m) => m.VideoCallComponent)
  },
  { path: '**', redirectTo: 'home' }
];
