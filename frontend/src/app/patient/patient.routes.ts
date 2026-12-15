import { Routes } from '@angular/router';

import { doctorResolver } from './booking/doctor.resolver';
import { singleDoctorRedirectGuard } from '../guards/single-doctor.guard';

export const patientRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./shell/patient-shell.component').then((m) => m.PatientShellComponent),
    children: [
      { path: '', redirectTo: 'doctors', pathMatch: 'full' },
      {
        path: 'doctors',
        canActivate: [singleDoctorRedirectGuard],
        loadComponent: () => import('./doctors/doctors-list.component').then((m) => m.DoctorsListComponent)
      },
      {
        path: 'doctors/:doctorId',
        resolve: { doctor: doctorResolver },
        loadComponent: () => import('./booking/booking.component').then((m) => m.BookingComponent)
      },
      {
        path: 'doctors/:doctorId/payment',
        resolve: { doctor: doctorResolver },
        loadComponent: () => import('./booking/payment.component').then((m) => m.PaymentComponent)
      },
      {
        path: 'payment/callback',
        loadComponent: () =>
          import('./payment-callback/payment-callback.component').then((m) => m.PaymentCallbackComponent)
      },
      {
        path: 'appointments',
        loadComponent: () =>
          import('./appointments/appointments-list.component').then((m) => m.AppointmentsListComponent)
      },
      {
        path: 'appointments/:id/ticket',
        loadComponent: () => import('./appointments/ticket.component').then((m) => m.TicketComponent)
      },
      {
        path: 'records',
        loadComponent: () =>
          import('./records/medical-records-list.component').then((m) => m.MedicalRecordsListComponent)
      },
      {
        path: 'profile',
        loadComponent: () => import('./profile/patient-profile.component').then((m) => m.PatientProfileComponent)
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
