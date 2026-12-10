import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { FirebaseConfigService } from '../../services/firebase-config.service';
import {
  IMAGEM_PADRAO_USUARIO,
  PerfilUsuario,
  UsuariosFirebaseService,
} from '../../services/usuarios-firebase.service';
import { FuncoesComum } from '../../shared/funcoes_comum';
import { firebaseErrorMessage } from '../../shared/firebase-error';

@Component({
  selector: 'app-usuarios',
  imports: [ReactiveFormsModule],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsuariosPage {
  private readonly formBuilder = inject(FormBuilder).nonNullable;
  private readonly usuariosFirebase = inject(UsuariosFirebaseService);
  private readonly funcoesComum = inject(FuncoesComum);
  private readonly router = inject(Router);
  readonly firebase = inject(FirebaseConfigService);
  private requisicaoImagem = 0;
  private requisicaoPerfil = 0;

  readonly modo = signal<'cadastro' | 'login'>('login');
  readonly novoUsuarioVisivel = signal(false);
  readonly perfil = signal<PerfilUsuario | null>(null);
  readonly carregando = signal(false);
  readonly status = signal('');
  readonly erro = signal('');
  readonly imagemAtual = signal(IMAGEM_PADRAO_USUARIO);
  readonly erroImagem = signal('');
  readonly senhaExclusao = new FormControl('', { nonNullable: true });
  readonly usuarioForm = this.formBuilder.group({
    usuario: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    telefone: [''],
    senha: ['', Validators.required],
  });
  readonly novoUsuarioForm = this.formBuilder.group({
    usuario: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    telefone: [''],
    senha: ['', [Validators.required, Validators.minLength(6)]],
  });

  constructor() {
    effect(() => {
      const user = this.firebase.currentUser();
      const requisicaoAtual = ++this.requisicaoPerfil;
      this.requisicaoImagem += 1;
      this.perfil.set(null);
      this.imagemAtual.set(IMAGEM_PADRAO_USUARIO);
      this.erroImagem.set('');
      if (!user) {
        this.carregando.set(false);
        return;
      }

      this.carregando.set(true);
      void this.usuariosFirebase.buscarPerfil().then(
        (perfil) => {
          if (requisicaoAtual !== this.requisicaoPerfil) {
            return;
          }
          this.perfil.set(perfil);
          if (perfil) {
            this.usuarioForm.patchValue({
              usuario: perfil.usuario,
              email: perfil.email,
              telefone: perfil.telefone,
            });
            this.imagemAtual.set(perfil.imagemUrl);
          }
          this.carregando.set(false);
        },
        (error: unknown) => {
          if (requisicaoAtual !== this.requisicaoPerfil) {
            return;
          }
          this.erro.set(firebaseErrorMessage(error));
          this.carregando.set(false);
        },
      );
    });
  }

  atualizarImagem(event: Event): void {
    const input = event.currentTarget as HTMLInputElement;
    const arquivo = input.files?.[0];
    if (!arquivo) {
      return;
    }

    const requisicaoAtual = ++this.requisicaoImagem;
    this.erroImagem.set('');
    input.value = '';

    void this.funcoesComum.lerImagemPng(arquivo).then(
      (imagem) => {
        if (requisicaoAtual === this.requisicaoImagem) {
          this.imagemAtual.set(imagem);
        }
      },
      (erro: unknown) => {
        if (requisicaoAtual === this.requisicaoImagem) {
          this.erroImagem.set(
            erro instanceof Error ? erro.message : 'Não foi possível carregar a imagem.',
          );
        }
      },
    );
  }

  async cadastrar(): Promise<void> {
    if (this.usuarioForm.invalid) {
      this.usuarioForm.markAllAsTouched();
      return;
    }

    this.carregando.set(true);
    this.erro.set('');
    const dados = this.usuarioForm.getRawValue();
    try {
      const perfil = await this.usuariosFirebase.cadastrar(
        dados.usuario,
        dados.email,
        dados.telefone,
        dados.senha,
        this.imagemAtual(),
      );
      this.perfil.set(perfil);
      this.imagemAtual.set(perfil.imagemUrl);
      this.status.set('Usuário cadastrado e autenticado com sucesso.');
      await this.router.navigateByUrl('/clientes');
    } catch (error: unknown) {
      this.erro.set(firebaseErrorMessage(error));
    } finally {
      this.carregando.set(false);
    }
  }

  async entrar(): Promise<void> {
    const { email, senha } = this.usuarioForm.getRawValue();
    if (!email || !senha) {
      this.usuarioForm.controls.email.markAsTouched();
      this.usuarioForm.controls.senha.markAsTouched();
      return;
    }

    this.carregando.set(true);
    this.erro.set('');
    try {
      await this.usuariosFirebase.entrar(email, senha);
      this.status.set('Autenticação realizada com sucesso.');
      await this.router.navigateByUrl('/clientes');
    } catch (error: unknown) {
      this.erro.set(firebaseErrorMessage(error));
    } finally {
      this.carregando.set(false);
    }
  }

  abrirNovoUsuario(): void {
    this.novoUsuarioForm.reset();
    this.novoUsuarioVisivel.set(true);
    this.erro.set('');
    this.status.set('');
  }

  cancelarNovoUsuario(): void {
    this.novoUsuarioVisivel.set(false);
    this.novoUsuarioForm.reset();
    this.erro.set('');
    this.status.set('');
  }

  async cadastrarNovoUsuario(): Promise<void> {
    if (this.novoUsuarioForm.invalid) {
      this.novoUsuarioForm.markAllAsTouched();
      return;
    }

    const dados = this.novoUsuarioForm.getRawValue();
    this.carregando.set(true);
    this.erro.set('');
    this.status.set('');

    try {
      await this.usuariosFirebase.cadastrarUsuarioAdicional(
        dados.usuario,
        dados.email,
        dados.telefone,
        dados.senha,
      );
      this.novoUsuarioVisivel.set(false);
      this.novoUsuarioForm.reset();
      this.status.set('Novo usuário cadastrado. Sua sessão permanece ativa.');
    } catch (error: unknown) {
      this.erro.set(firebaseErrorMessage(error));
    } finally {
      this.carregando.set(false);
    }
  }

  async salvarPerfil(): Promise<void> {
    const perfil = this.perfil();
    if (!perfil) {
      return;
    }

    const dados = this.usuarioForm.getRawValue();
    const perfilAtualizado = {
      ...perfil,
      usuario: dados.usuario,
      telefone: dados.telefone,
      imagemUrl: this.imagemAtual(),
    };
    this.carregando.set(true);
    this.erro.set('');
    try {
      const perfilSalvo = await this.usuariosFirebase.atualizarPerfil(perfilAtualizado);
      this.perfil.set(perfilSalvo);
      this.imagemAtual.set(perfilSalvo.imagemUrl);
      this.status.set('Perfil atualizado com sucesso.');
    } catch (error: unknown) {
      this.erro.set(firebaseErrorMessage(error));
    } finally {
      this.carregando.set(false);
    }
  }

  async excluirConta(): Promise<void> {
    if (!this.perfil()) {
      return;
    }

    const senha = this.senhaExclusao.value;
    if (!senha) {
      this.erro.set('Informe sua senha para confirmar a exclusão da conta.');
      return;
    }

    this.carregando.set(true);
    this.erro.set('');
    try {
      await this.usuariosFirebase.excluirConta(senha);
      this.perfil.set(null);
      this.senhaExclusao.setValue('');
      this.status.set('Conta excluída.');
    } catch (error: unknown) {
      this.erro.set(firebaseErrorMessage(error));
    } finally {
      this.carregando.set(false);
    }
  }

  alternarModo(): void {
    this.modo.update((modo) => (modo === 'cadastro' ? 'login' : 'cadastro'));
    this.status.set('');
    this.erro.set('');
  }
}
