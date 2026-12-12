import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  effect,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FirebaseConfigService } from './services/firebase-config.service';
import type { PerfilUsuario } from './services/usuarios-firebase.service';
import { firebaseErrorMessage } from './shared/firebase-error';
import { PanelMoedas } from './components/cotacao_moedas/panel_moedas';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, PanelMoedas],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly firebase = inject(FirebaseConfigService);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private requisicaoPerfil = 0;
  private readonly perfilDoUsuarioAtual = computed(() => {
    const usuarioId = this.firebase.currentUser()?.uid;
    const perfil = this.firebase.perfilUsuario();
    return perfil?.id === usuarioId ? perfil : null;
  });

  readonly usuarioAutenticado = computed(() => this.firebase.currentUser() !== null);
  readonly perfilUsuario = this.firebase.perfilUsuario;
  readonly erroPerfil = signal('');
  readonly nomeUsuario = computed(() =>
    this.perfilDoUsuarioAtual()?.usuario.trim()
    || this.firebase.currentUser()?.displayName
    || this.firebase.currentUser()?.email
    || 'Usuário',
  );
  readonly imagemUsuario = computed(() =>
    this.perfilDoUsuarioAtual()?.imagemUrl
    || this.firebase.currentUser()?.photoURL
    || '/images/users.png',
  );
  readonly dialogLogout = viewChild<ElementRef<HTMLDialogElement>>('dialogLogout');
  readonly erroLogout = signal('');
  readonly logoutEmAndamento = signal(false);

  constructor() {
    effect(() => {
      const usuario = this.firebase.currentUser();
      const requisicaoAtual = ++this.requisicaoPerfil;
      this.firebase.perfilUsuario.set(null);
      this.erroPerfil.set('');
      this.erroLogout.set('');
      if (!usuario) {
        return;
      }

      void this.carregarPerfil().then(
        (perfil) => {
          if (requisicaoAtual === this.requisicaoPerfil) {
            this.firebase.perfilUsuario.set(perfil);
          }
        },
        (erro: unknown) => {
          if (requisicaoAtual === this.requisicaoPerfil) {
            this.erroPerfil.set(firebaseErrorMessage(erro));
          }
        },
      );
    });
  }

  abrirConfirmacaoLogout(): void {
    this.erroLogout.set('');
    this.dialogLogout()?.nativeElement.showModal();
  }

  cancelarLogout(): void {
    this.dialogLogout()?.nativeElement.close();
    this.erroLogout.set('');
  }

  async confirmarLogout(): Promise<void> {
    this.logoutEmAndamento.set(true);
    this.erroLogout.set('');
    try {
      const { UsuariosFirebaseService } = await import('./services/usuarios-firebase.service');
      await this.injector.get(UsuariosFirebaseService).sair();
      this.dialogLogout()?.nativeElement.close();
      await this.router.navigateByUrl('/usuarios');
    } catch (erro: unknown) {
      this.erroLogout.set(firebaseErrorMessage(erro));
    } finally {
      this.logoutEmAndamento.set(false);
    }
  }

  private async carregarPerfil(): Promise<PerfilUsuario | null> {
    const { UsuariosFirebaseService } = await import('./services/usuarios-firebase.service');
    return this.injector.get(UsuariosFirebaseService).buscarPerfil();
  }
}
