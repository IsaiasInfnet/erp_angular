import { Injectable, inject } from '@angular/core';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getFirestore,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { FirebaseClientService } from './firebase-client.service';
import { FirebaseConfigService } from './firebase-config.service';
import { FIREBASE_COLLECTIONS } from './firebase-collections';
import { FirebaseStorageService } from './firebase-storage.service';

export const IMAGEM_PADRAO_USUARIO = '/images/profess_isaias.png';

export interface PerfilUsuario {
  id: string;
  usuario: string;
  email: string;
  telefone: string;
  imagemUrl: string;
}

@Injectable({ providedIn: 'root' })
export class UsuariosFirebaseService {
  private readonly firebase = inject(FirebaseConfigService);
  private readonly database = inject(FirebaseClientService);
  private readonly storage = inject(FirebaseStorageService);

  async cadastrar(
    usuario: string,
    email: string,
    telefone: string,
    senha: string,
    imagemUrl: string = IMAGEM_PADRAO_USUARIO,
  ): Promise<PerfilUsuario> {
    const credential = await createUserWithEmailAndPassword(
      this.firebase.requireAuth(),
      email,
      senha,
    );
    const imagemPersistida = await this.storage.persistirImagem(
      FIREBASE_COLLECTIONS.usuarios,
      credential.user.uid,
      imagemUrl,
    );
    const perfil: PerfilUsuario = {
      id: credential.user.uid,
      usuario,
      email: credential.user.email ?? email,
      telefone,
      imagemUrl: imagemPersistida,
    };

    await setDoc(doc(this.database.requireFirestore(), FIREBASE_COLLECTIONS.usuarios, perfil.id), {
      usuario: perfil.usuario,
      email: perfil.email,
      telefone: perfil.telefone,
      imagemUrl: perfil.imagemUrl,
      criadoEm: serverTimestamp(),
    });
    this.firebase.currentUser.set(credential.user);
    this.firebase.perfilUsuario.set(perfil);
    return perfil;
  }

  async cadastrarUsuarioAdicional(
    usuario: string,
    email: string,
    telefone: string,
    senha: string,
  ): Promise<PerfilUsuario> {
    const appSecundaria = initializeApp(
      this.firebase.options,
      `erp-user-registration-${Date.now()}`,
    );
    const authSecundario = getAuth(appSecundaria);

    try {
      const credential = await createUserWithEmailAndPassword(
        authSecundario,
        email,
        senha,
      );
      const imagemUrl = IMAGEM_PADRAO_USUARIO;
      const perfil: PerfilUsuario = {
        id: credential.user.uid,
        usuario,
        email: credential.user.email ?? email,
        telefone,
        imagemUrl,
      };

      await setDoc(
        doc(getFirestore(appSecundaria), FIREBASE_COLLECTIONS.usuarios, perfil.id),
        {
          usuario: perfil.usuario,
          email: perfil.email,
          telefone: perfil.telefone,
          imagemUrl: perfil.imagemUrl,
          criadoEm: serverTimestamp(),
        },
      );

      return perfil;
    } finally {
      try {
        if (authSecundario.currentUser) {
          await signOut(authSecundario);
        }
      } finally {
        await deleteApp(appSecundaria);
      }
    }
  }

  async entrar(email: string, senha: string): Promise<void> {
    const credential = await signInWithEmailAndPassword(
      this.firebase.requireAuth(),
      email,
      senha,
    );
    this.firebase.currentUser.set(credential.user);
  }

  async buscarPerfil(): Promise<PerfilUsuario | null> {
    const user = this.firebase.requireAuth().currentUser;
    if (!user) {
      this.firebase.perfilUsuario.set(null);
      return null;
    }

    const perfil = await getDoc(
      doc(this.database.requireFirestore(), FIREBASE_COLLECTIONS.usuarios, user.uid),
    );
    if (!perfil.exists()) {
      const perfilPadrao = {
        id: user.uid,
        usuario: '',
        email: user.email ?? '',
        telefone: '',
        imagemUrl: IMAGEM_PADRAO_USUARIO,
      };
      this.firebase.perfilUsuario.set(perfilPadrao);
      return perfilPadrao;
    }

    const data = perfil.data();
    const perfilCarregado = {
      id: user.uid,
      usuario: String(data['usuario'] ?? ''),
      email: String(data['email'] ?? user.email ?? ''),
      telefone: String(data['telefone'] ?? ''),
      imagemUrl: String(data['imagemUrl'] ?? IMAGEM_PADRAO_USUARIO),
    };
    this.firebase.perfilUsuario.set(perfilCarregado);
    return perfilCarregado;
  }

  async atualizarPerfil(perfil: PerfilUsuario): Promise<PerfilUsuario> {
    const user = this.firebase.requireAuth().currentUser;
    if (!user || user.uid !== perfil.id) {
      throw new Error('Somente o próprio usuário pode alterar seu perfil.');
    }

    const imagemUrl = await this.storage.persistirImagem(
      FIREBASE_COLLECTIONS.usuarios,
      perfil.id,
      perfil.imagemUrl,
    );
    const perfilAtualizado = { ...perfil, imagemUrl };
    await setDoc(
      doc(this.database.requireFirestore(), FIREBASE_COLLECTIONS.usuarios, perfil.id),
      {
        usuario: perfil.usuario,
        email: perfil.email,
        telefone: perfil.telefone,
        imagemUrl: perfilAtualizado.imagemUrl,
      },
      { merge: true },
    );
    this.firebase.perfilUsuario.set(perfilAtualizado);
    return perfilAtualizado;
  }

  async excluirConta(senha: string): Promise<void> {
    const user = this.firebase.requireAuth().currentUser;
    if (!user?.email) {
      throw new Error('Entre novamente para excluir a conta.');
    }

    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, senha));
    await deleteDoc(doc(this.database.requireFirestore(), FIREBASE_COLLECTIONS.usuarios, user.uid));
    await deleteUser(user);
    this.firebase.currentUser.set(null);
    this.firebase.perfilUsuario.set(null);
  }

  async sair(): Promise<void> {
    await signOut(this.firebase.requireAuth());
    this.firebase.currentUser.set(null);
    this.firebase.perfilUsuario.set(null);
  }
}
