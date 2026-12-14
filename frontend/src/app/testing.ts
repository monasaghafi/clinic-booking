// Small fixtures shared by the spec files.
import { Doctor, User } from './models/models';

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 1,
    email: 'patient@test.com',
    full_name: 'Patient One',
    role: 'patient',
    is_active: true,
    ...overrides
  };
}

export function makeDoctor(overrides: Partial<Doctor> = {}): Doctor {
  return {
    id: 7,
    visit_duration_minutes: 30,
    visit_price: 450000,
    user: makeUser({ id: 2, email: 'doc@test.com', full_name: 'Dr. Test', role: 'doctor' }),
    specialty: { id: 1, name: 'قلب' },
    ...overrides
  };
}
