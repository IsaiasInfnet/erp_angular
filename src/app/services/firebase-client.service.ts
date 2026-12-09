import { Injectable, inject } from '@angular/core';
import { getFirestore } from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import type { FirebaseStorage } from 'firebase/storage';
import { FirebaseConfigService } from './firebase-config.service';

@Injectable({ providedIn: 'root' })
export class FirebaseClientService {
  private readonly config = inject(FirebaseConfigService);
  readonly configured = this.config.configured;
  readonly currentUser = this.config.currentUser;
  readonly authReady = this.config.authReady;
  readonly authError = this.config.authError;
  readonly firestore: Firestore | null = this.config.app ? getFirestore(this.config.app) : null;
  readonly storage: FirebaseStorage | null =
    this.config.app && this.config.options.storageBucket ? getStorage(this.config.app) : null;

  requireAuth() {
    return this.config.requireAuth();
  }

  requireFirestore(): Firestore {
    if (!this.firestore) {
      throw new Error('Configure o Firebase em src/environments/environment.ts.');
    }
    return this.firestore;
  }

  requireStorage(): FirebaseStorage {
    if (!this.storage) {
      throw new Error('Configure o storageBucket do Firebase em src/environments/environment.ts.');
    }
    return this.storage;
  }
}
