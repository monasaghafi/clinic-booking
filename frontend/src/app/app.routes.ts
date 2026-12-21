import { Routes } from '@angular/router';

import { authGuard } from './guards/auth.guard';
import { roleGuard } from './guards/role.guard';

export const routes: Routes = [
  // The home page answers at '/' (its canonical address) and, for old links, at '/home'.
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./home/home.component').then((m) => m.HomeComponent)
  },
  {
    path: 'home',
    loadComponent: () => import('./home/home.component').then((m) => m.HomeComponent)
  },
  // Public, indexable pages. :doctorId / :specialtyId are readable slugs such as
  // '3-دکتر-سارا-احمدی'; only the leading number is used to look the item up.
  {
    path: 'doctors/:doctorId',
    loadComponent: () => import('./doctor-public/doctor-public.component').then((m) => m.DoctorPublicComponent)
  },
  {
    path: 'specialties',
    loadComponent: () => import('./specialties/specialty-page.component').then((m) => m.SpecialtyPageComponent)
  },
  {
    path: 'specialties/:specialtyId',
    loadComponent: () => import('./specialties/specialty-page.component').then((m) => m.SpecialtyPageComponent)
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
  { path: '**', redirectTo: '' }
];
