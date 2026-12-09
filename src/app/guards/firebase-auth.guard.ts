import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router } from '@angular/router';
import { filter, map, take } from 'rxjs';
import { FirebaseConfigService } from '../services/firebase-config.service';

export const firebaseAuthGuard: CanActivateFn = () => {
  const firebase = inject(FirebaseConfigService);
  const router = inject(Router);

  return toObservable(firebase.authReady).pipe(
    filter((ready) => ready),
    take(1),
    map(() => (firebase.currentUser() ? true : router.parseUrl('/usuarios'))),
  );
};
