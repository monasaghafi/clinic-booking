import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { ClinicSettingsService } from '../services/clinic-settings.service';

/** In single-doctor mode there is no doctor list: go straight to booking. */
export const singleDoctorRedirectGuard: CanActivateFn = () => {
  const doctor = inject(ClinicSettingsService).primaryDoctor();
  return doctor ? inject(Router).createUrlTree(['/patient', 'doctors', doctor.id]) : true;
};
