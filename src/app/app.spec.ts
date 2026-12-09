import { TestBed } from '@angular/core/testing';
import { WritableSignal, signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { FirebaseConfigService } from './services/firebase-config.service';
import type { PerfilUsuario } from './services/usuarios-firebase.service';
import { UsuariosFirebaseService } from './services/usuarios-firebase.service';
import { vi } from 'vitest';

describe('App', () => {
  let currentUser: WritableSignal<{
    uid: string;
    email: string;
    displayName: string | null;
    photoURL: string | null;
  } | null>;
  let perfilUsuario: WritableSignal<PerfilUsuario | null>;

  beforeEach(async () => {
    currentUser = signal({
      uid: 'test-user',
      email: 'test@example.com',
      displayName: null,
      photoURL: null,
    });
    perfilUsuario = signal<PerfilUsuario | null>(null);
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        {
          provide: FirebaseConfigService,
          useValue: {
            configured: false,
            authReady: signal(true),
            currentUser,
            perfilUsuario,
          },
        },
        {
          provide: UsuariosFirebaseService,
          useValue: {
            buscarPerfil: async () => perfilUsuario(),
            sair: async () => {
              currentUser.set(null);
              perfilUsuario.set(null);
            },
          },
        },
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the sidebar navigation', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Gestão da empresa');
    expect(compiled.querySelector('.auth-message')?.textContent)
      .toContain('Selecione uma opção para abrir');
    expect(compiled.querySelector('.auth-message')?.classList.contains('authenticated'))
      .toBe(true);
    expect(compiled.querySelector('.sidebar')?.classList.contains('authenticated')).toBe(true);
    expect(compiled.querySelector('.usuario-nome')?.textContent).toContain('test@example.com');
    expect(compiled.querySelector('.usuario-avatar')?.getAttribute('src'))
      .toBe('/images/profess_isaias.png');
    expect(compiled.querySelector('.logout-action')?.textContent).toContain('Logout');
    expect(Array.from(compiled.querySelectorAll('nav a')).map((link) => link.textContent?.trim()))
      .toEqual(['Clientes', 'Produtos', 'Pedidos', 'Workflow Pedidos', 'Dashboard', 'Usuários']);
  });

  it('should show an unauthenticated message and restore the authenticated state reactively', () => {
    const fixture = TestBed.createComponent(App);
    const auth = TestBed.inject(FirebaseConfigService);
    const user = auth.currentUser();
    fixture.detectChanges();

    auth.currentUser.set(null);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.auth-message')?.textContent)
      .toContain('Necessário está autenticado');
    expect(compiled.querySelector('.auth-message')?.classList.contains('unauthenticated'))
      .toBe(true);
    expect(compiled.querySelector('.sidebar')?.classList.contains('authenticated')).toBe(false);

    if (!user) {
      throw new Error('The authenticated test user was not configured.');
    }
    auth.currentUser.set(user);
    fixture.detectChanges();

    expect(compiled.querySelector('.auth-message')?.textContent)
      .toContain('Selecione uma opção para abrir');
    expect(compiled.querySelector('.auth-message')?.classList.contains('authenticated'))
      .toBe(true);
    expect(compiled.querySelector('.sidebar')?.classList.contains('authenticated')).toBe(true);
  });

  it('should confirm logout, cancel on No, and return to the users page on Sim', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    Object.defineProperty(dialog, 'showModal', {
      configurable: true,
      value: () => dialog.setAttribute('open', ''),
    });
    Object.defineProperty(dialog, 'close', {
      configurable: true,
      value: () => dialog.removeAttribute('open'),
    });

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.logout-action')
      ?.click();
    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain('Deseja Encerrar a Sessão?');

    Array.from(dialog.querySelectorAll('button'))
      .find((button) => button.textContent?.trim() === 'Não')
      ?.click();
    expect(dialog.open).toBe(false);
    expect(currentUser()).not.toBeNull();

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.logout-action')
      ?.click();
    Array.from(dialog.querySelectorAll('button'))
      .find((button) => button.textContent?.trim() === 'Sim')
      ?.click();

    await vi.waitFor(() => {
      expect(currentUser()).toBeNull();
      expect(TestBed.inject(Router).url).toBe('/usuarios');
    });
  });

  it('should open the products page when its button is clicked', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const productsLink = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('a')
    ).find((link) => link.textContent?.trim() === 'Produtos');
    productsLink?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(TestBed.inject(Router).url).toBe('/produtos');
    expect((fixture.nativeElement as HTMLElement).querySelector('app-produtos')).toBeTruthy();
  });

  it('should open the users page when its menu item is clicked', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const usersLink = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('a')
    ).find((link) => link.textContent?.trim() === 'Usuários');
    usersLink?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(TestBed.inject(Router).url).toBe('/usuarios');
    expect((fixture.nativeElement as HTMLElement).querySelector('app-usuarios')).toBeTruthy();
  });
});
