import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';

import { DoctorsService } from '../../services/doctors.service';
import { Doctor } from '../../models/models';

export const doctorResolver: ResolveFn<Doctor> = (route) => {
  const doctorsService = inject(DoctorsService);
  return doctorsService.getDoctor(Number(route.paramMap.get('doctorId')));
};
