import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal, type WritableSignal } from '@angular/core';
import { Router } from '@angular/router';
import { vi, type Mock } from 'vitest';
import { PerfilUsuario, UsuariosFirebaseService } from '../../services/usuarios-firebase.service';
import { FirebaseConfigService } from '../../services/firebase-config.service';
import { FuncoesComum } from '../../shared/funcoes_comum';
import { UsuariosPage } from './usuarios';

describe('UsuariosPage', () => {
  let component: UsuariosPage;
  let fixture: ComponentFixture<UsuariosPage>;
  let usuarioAutenticado: WritableSignal<{ uid: string; email: string } | null>;
  let cadastrar: Mock<
    (
      usuario: string,
      email: string,
      telefone: string,
      senha: string,
      imagemUrl: string,
    ) => Promise<PerfilUsuario>
  >;
  let cadastrarUsuarioAdicional: Mock<
    (
      usuario: string,
      email: string,
      telefone: string,
      senha: string,
    ) => Promise<PerfilUsuario>
  >;
  let navegarPara: Mock<(url: string) => Promise<boolean>>;
  const imagemTeste = 'data:image/png;base64,dGVzdGU=';

  beforeEach(async () => {
    usuarioAutenticado = signal<{ uid: string; email: string } | null>(null);
    cadastrar = vi.fn(async (
      usuario: string,
      email: string,
      telefone: string,
      _senha: string,
      imagemUrl: string,
    ): Promise<PerfilUsuario> => ({
      id: 'uid-teste',
      usuario,
      email,
      telefone,
      imagemUrl,
    }));
    navegarPara = vi.fn(async () => true);
    cadastrarUsuarioAdicional = vi.fn(async (
      usuario: string,
      email: string,
      telefone: string,
    ): Promise<PerfilUsuario> => ({
      id: 'uid-novo',
      usuario,
      email,
      telefone,
      imagemUrl: '/images/profess_isaias.png',
    }));

    await TestBed.configureTestingModule({
      imports: [UsuariosPage],
      providers: [
        { provide: Router, useValue: { navigateByUrl: navegarPara } },
        {
          provide: FirebaseConfigService,
          useValue: {
            configured: true,
            currentUser: usuarioAutenticado,
            authError: signal(''),
          },
        },
        {
          provide: UsuariosFirebaseService,
          useValue: {
            cadastrar,
            cadastrarUsuarioAdicional,
            entrar: vi.fn(),
            buscarPerfil: vi.fn(async () => null),
            atualizarPerfil: vi.fn(),
            sair: vi.fn(),
            excluirConta: vi.fn(),
          },
        },
        {
          provide: FuncoesComum,
          useValue: { lerImagemPng: vi.fn(async () => imagemTeste) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UsuariosPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should preview and include the selected PNG when registering a user', async () => {
    component.alternarModo();
    fixture.detectChanges();

    const linhaIdentificacao = fixture.nativeElement.querySelector('.usuario-identificacao');
    expect(linhaIdentificacao?.querySelector('.foto-container')).not.toBeNull();
    expect(linhaIdentificacao?.querySelector('label[for="usuario"]')?.textContent)
      .toContain('Usuário');
    expect(linhaIdentificacao?.querySelector('#usuario')).not.toBeNull();

    component.usuarioForm.setValue({
      usuario: 'Ana Silva',
      email: 'ana@example.com',
      telefone: '11999999999',
      senha: 'senha-segura',
    });

    const input = fixture.nativeElement.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const arquivo = new File([new Uint8Array([137, 80, 78, 71])], 'usuario.png', {
      type: 'image/png',
    });
    Object.defineProperty(input, 'files', { configurable: true, value: [arquivo] });
    input.dispatchEvent(new Event('change'));

    await vi.waitFor(() => {
      expect(component.imagemAtual()).toBe(imagemTeste);
    });

    await component.cadastrar();

    expect(cadastrar).toHaveBeenCalledWith(
      'Ana Silva',
      'ana@example.com',
      '11999999999',
      'senha-segura',
      imagemTeste,
    );
    expect(component.perfil()?.imagemUrl).toBe(imagemTeste);
    expect(navegarPara).toHaveBeenCalledWith('/clientes');
  });

  it('should start in login mode when no user is authenticated', () => {
    expect(component.modo()).toBe('login');
    expect(fixture.nativeElement.querySelector('h3')?.textContent).toContain('Entrar');
    expect(fixture.nativeElement.querySelector('button[type="submit"]')?.textContent)
      .toContain('Entrar');
  });

  it('should open and cancel the new-user form without changing the current profile', async () => {
    usuarioAutenticado.set({ uid: 'uid-atual', email: 'atual@example.com' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const botaoNovoUsuario = fixture.nativeElement.querySelector(
      '.botao-novo-usuario',
    ) as HTMLButtonElement | null;
    expect(botaoNovoUsuario?.textContent).toContain('Novo usuário');
    botaoNovoUsuario?.click();
    fixture.detectChanges();

    expect(component.novoUsuarioVisivel()).toBe(true);
    expect(fixture.nativeElement.querySelector('#novoEmail')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#email')).toBeNull();

    component.novoUsuarioForm.patchValue({
      usuario: 'Cadastro cancelado',
      email: 'cancelado@example.com',
      telefone: '11999999999',
      senha: 'senha-segura',
    });
    const botaoCancelar = fixture.nativeElement.querySelector(
      '.botao-cancelar',
    ) as HTMLButtonElement;
    botaoCancelar.click();
    fixture.detectChanges();

    expect(component.novoUsuarioVisivel()).toBe(false);
    expect(component.novoUsuarioForm.getRawValue()).toEqual({
      usuario: '',
      email: '',
      telefone: '',
      senha: '',
    });
    expect(fixture.nativeElement.querySelector('#email')).not.toBeNull();
    expect(usuarioAutenticado()?.uid).toBe('uid-atual');
  });

  it('should create an additional user and keep the current session active', async () => {
    usuarioAutenticado.set({ uid: 'uid-atual', email: 'atual@example.com' });
    fixture.detectChanges();
    await fixture.whenStable();
    component.abrirNovoUsuario();
    component.novoUsuarioForm.setValue({
      usuario: 'Novo usuário',
      email: 'novo@example.com',
      telefone: '11988887777',
      senha: 'senha-segura',
    });

    await component.cadastrarNovoUsuario();

    expect(cadastrarUsuarioAdicional).toHaveBeenCalledWith(
      'Novo usuário',
      'novo@example.com',
      '11988887777',
      'senha-segura',
    );
    expect(component.novoUsuarioVisivel()).toBe(false);
    expect(component.status()).toContain('Sua sessão permanece ativa');
    expect(usuarioAutenticado()?.uid).toBe('uid-atual');
    expect(navegarPara).not.toHaveBeenCalled();
  });

});
