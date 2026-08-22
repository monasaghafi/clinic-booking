import { APP_INITIALIZER, Provider, inject } from '@angular/core';
import { catchError, of } from 'rxjs';

import { AuthService } from '../services/auth.service';

function restoreSession(): () => Promise<void> {
  const authService = inject(AuthService);

  return () =>
    new Promise<void>((resolve) => {
      const token = authService.getToken();
      if (!token) {
        resolve();
        return;
      }

      authService
        .fetchCurrentUser()
        .pipe(
          catchError(() => {
            authService.logout();
            return of(null);
          })
        )
        .subscribe(() => resolve());
    });
}

export function provideSessionRestore(): Provider {
  return {
    provide: APP_INITIALIZER,
    useFactory: restoreSession,
    multi: true
  };
}
