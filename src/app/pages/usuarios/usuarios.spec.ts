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

});
