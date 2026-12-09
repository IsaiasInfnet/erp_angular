import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { getApp, getApps, initializeApp } from 'firebase/app';
import type { FirebaseApp, FirebaseOptions } from 'firebase/app';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import type { Auth, User } from 'firebase/auth';
import type { PerfilUsuario } from './usuarios-firebase.service';
import { environment } from '../../environments/environment';

function isFirebaseConfigured(config: FirebaseOptions): boolean {
  return Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
}

@Injectable({ providedIn: 'root' })
export class FirebaseConfigService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly destroyRef = inject(DestroyRef);
  readonly configured = this.isBrowser && isFirebaseConfigured(environment.firebase);
  readonly currentUser = signal<User | null>(null);
  readonly perfilUsuario = signal<PerfilUsuario | null>(null);
  readonly authReady = signal(!this.configured);
  readonly authError = signal('');
  readonly options = environment.firebase;
  readonly app: FirebaseApp | null;
  readonly auth: Auth | null;

  constructor() {
    if (!this.configured) {
      this.app = null;
      this.auth = null;
      return;
    }

    this.app = getApps().some((app) => app.name === 'erp-company')
      ? getApp('erp-company')
      : initializeApp(this.options, 'erp-company');
    this.auth = getAuth(this.app);

    const unsubscribe = onAuthStateChanged(
      this.auth,
      (user) => {
        this.currentUser.set(user);
        this.authReady.set(true);
      },
      (error: Error) => {
        this.authError.set(error.message);
        this.authReady.set(true);
      },
    );
    this.destroyRef.onDestroy(unsubscribe);
  }

  requireAuth(): Auth {
    if (!this.auth) {
      throw new Error('Configure o Firebase em src/environments/environment.ts.');
    }
    return this.auth;
  }
}
