import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from '../services/auth.service';
import { UserRole } from '../models/models';

const HOME_BY_ROLE: Record<UserRole, string> = {
  patient: '/patient/doctors',
  doctor: '/doctor/today',
  admin: '/admin/specialties'
};

export function roleGuard(...roles: UserRole[]): CanActivateFn {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);
    const role = authService.currentUser()?.role;

    if (role && roles.includes(role)) {
      return true;
    }

    return router.createUrlTree([role ? HOME_BY_ROLE[role] : '/login']);
  };
}
