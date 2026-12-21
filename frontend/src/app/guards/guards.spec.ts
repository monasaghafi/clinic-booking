import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { signal } from '@angular/core';

import { authGuard } from './auth.guard';
import { roleGuard } from './role.guard';
import { AuthService } from '../services/auth.service';
import { User } from '../models/models';
import { makeUser } from '../testing';

describe('route guards', () => {
  const user = signal<User | null>(null);
  const fakeAuth = {
    currentUser: user.asReadonly(),
    isLoggedIn: () => user() !== null
  };

  const route = {} as ActivatedRouteSnapshot;
  const state = { url: '/patient/records' } as RouterStateSnapshot;

  beforeEach(() => {
    user.set(null);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: fakeAuth }]
    });
  });

  const run = (guard: any) => TestBed.runInInjectionContext(() => guard(route, state));
  const serialize = (tree: UrlTree) => TestBed.inject(Router).serializeUrl(tree);

  it('authGuard sends a logged-out visitor to login with a returnUrl', () => {
    const result = run(authGuard) as UrlTree;
    expect(serialize(result)).toBe('/login?returnUrl=%2Fpatient%2Frecords');
  });

  it('authGuard lets a logged-in user through', () => {
    user.set(makeUser());
    expect(run(authGuard)).toBeTrue();
  });

  it('roleGuard allows the right role', () => {
    user.set(makeUser({ role: 'doctor' }));
    expect(run(roleGuard('doctor'))).toBeTrue();
  });

  it('roleGuard sends other roles to their own home page', () => {
    user.set(makeUser({ role: 'patient' }));
    expect(serialize(run(roleGuard('admin')) as UrlTree)).toBe('/patient/doctors');

    user.set(makeUser({ role: 'admin' }));
    expect(serialize(run(roleGuard('doctor')) as UrlTree)).toBe('/admin/dashboard');
  });

  it('roleGuard sends a logged-out visitor to login', () => {
    expect(serialize(run(roleGuard('patient')) as UrlTree)).toBe('/login');
  });
});
