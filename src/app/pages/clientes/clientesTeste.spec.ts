import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Signal, WritableSignal, signal } from '@angular/core';
import { vi } from 'vitest';
import { Cliente } from '../../models/clientes.model';
import {
  ClientesCatalogoService,
  formatarDataInsert,
} from '../../services/clientes-catalogo.service';

import { Clientes } from './clientes';

describe('Clientes - clientesTeste', () => {
  let component: Clientes;
  let fixture: ComponentFixture<Clientes>;
  let clientes: WritableSignal<Cliente[]>;
  let catalogoClientes: {
    clientes: Signal<Cliente[]>;
    loading: Signal<boolean>;
    error: Signal<string>;
    salvar: (cliente: Cliente) => Promise<Cliente>;
    excluir: (id: number) => Promise<void>;
  };

  beforeEach(async () => {
    clientes = signal<Cliente[]>([]);
    const loading = signal(false);
    const error = signal('');
    catalogoClientes = {
      clientes: clientes.asReadonly(),
      loading: loading.asReadonly(),
      error: error.asReadonly(),
      salvar: async (cliente: Cliente) => {
        const id = cliente.id || clientes().reduce(
          (maiorId, atual) => Math.max(maiorId, atual.id),
          0,
        ) + 1;
        const salvo = new Cliente(
          id,
          cliente.nome,
          cliente.email,
          cliente.telefone,
          cliente.cpf,
          cliente.kind,
          cliente.dataInsert,
          cliente.imagemUrl,
        );
        clientes.update((atuais) =>
          atuais.some((atual) => atual.id === salvo.id)
            ? atuais.map((atual) => atual.id === salvo.id ? salvo : atual)
            : [...atuais, salvo],
        );
        return salvo;
      },
      excluir: async (id: number) => clientes.update((atuais) =>
        atuais.filter((atual) => atual.id !== id),
      ),
    };
    await TestBed.configureTestingModule({
      imports: [Clientes],
      providers: [{ provide: ClientesCatalogoService, useValue: catalogoClientes }],
    }).compileComponents();

    fixture = TestBed.createComponent(Clientes);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should filter the Firebase customer list by text without accents or case sensitivity', () => {
    clientes.set([
      new Cliente(1, 'João da Silva', 'joao@example.com', '+55 (11) 99999-9999', '', '', new Date()),
      new Cliente(2, 'Maria Souza', 'maria@example.com', '+55 (21) 98888-8888', '', '', new Date()),
    ]);

    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('#buscar-clientes') as HTMLInputElement;
    input.value = 'JOAO';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.clientesFiltrados().map((cliente) => cliente.id)).toEqual([1]);

    input.value = 'maria@example.com';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(component.clientesFiltrados().map((cliente) => cliente.id)).toEqual([2]);

    input.value = 'inexistente';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(component.clientesFiltrados()).toEqual([]);
  });

  it('should submit the customer form values', async () => {
    component.clientesForm.setValue({
      nome: 'Ana Silva',
      email: 'ana@example.com',
      telefone: '+55 (11) 99999-9999',
    });

    it('should format the insertion date for storage as day/month/year and 24-hour time', () => {
      expect(formatarDataInsert(new Date(2026, 11, 2, 9, 5))).toBe('02/12/2026 - 09:05');
    });

    await component.clientes();

    expect(component.clientesGrid()).toEqual([
      expect.objectContaining({
        id: 1,
        nome: 'Ana Silva',
        email: 'ana@example.com',
        telefone: '+55 (11) 99999-9999',
      }),
    ]);
    expect(TestBed.inject(ClientesCatalogoService).clientes()).toEqual(component.clientesGrid());
    expect(component.colunasClientes.map(({ field }) => field)).toEqual([
      'id',
      'nome',
      'email',
      'telefone',
      undefined,
    ]);
  });

  it('should reveal the form only for a new or selected customer and update that row', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).toBeNull();

    component.novoCliente();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();

    component.clientesForm.setValue({
      nome: 'Ana Silva',
      email: 'ana@example.com',
      telefone: '11999999999',
    });
    await component.clientes();
    component.fecharFicha();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).toBeNull();

    component.selecionarCliente(component.clientesGrid()[0]);
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('#nome') as HTMLInputElement).value)
      .toBe('Ana Silva');

    component.clientesForm.controls.email.setValue('ana.silva@example.com');
    await component.clientes();

    expect(component.clientesGrid()).toHaveLength(1);
    expect(component.clientesGrid()[0].id).toBe(1);
    expect(component.clientesGrid()[0].email).toBe('ana.silva@example.com');
    expect(TestBed.inject(ClientesCatalogoService).clientes()).toEqual(component.clientesGrid());
  });

  it('should delete the selected customer and update its signal-backed catalog', async () => {
    component.novoCliente();
    component.clientesForm.setValue({
      nome: 'Ana Silva',
      email: 'ana@example.com',
      telefone: '',
    });
    await component.clientes();
    component.selecionarCliente(component.clientesGrid()[0]);

    await component.excluirCliente();

    expect(component.clientesGrid()).toEqual([]);
    expect(TestBed.inject(ClientesCatalogoService).clientes()).toEqual([]);
    expect(component.clienteSelecionado()).toBeNull();
    expect(component.fichaVisivel()).toBe(false);
  });

  it('should apply the Brazilian phone mask while typing', () => {
    fixture.detectChanges();
    component.novoCliente();
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('#telefone') as HTMLInputElement;
    input.value = '27999999999';
    input.dispatchEvent(new Event('input'));

    expect(input.value).toBe('+55 (27) 99999-9999');
    expect(component.clientesForm.controls.telefone.value).toBe('+55 (27) 99999-9999');
  });

  it('should preview and save a selected PNG image on the customer model', async () => {
    fixture.detectChanges();
    component.novoCliente();
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('.entrada-imagem') as HTMLInputElement;
    const arquivo = new File([new Uint8Array([137, 80, 78, 71])], 'cliente.png', {
      type: 'image/png',
    });
    Object.defineProperty(input, 'files', { configurable: true, value: [arquivo] });
    input.dispatchEvent(new Event('change'));

    await vi.waitFor(() => {
      expect(component.imagemAtual()).toContain('data:image/png;base64,');
    });

    await component.clientes();
    expect(component.clientesGrid()[0].imagemUrl).toBe(component.imagemAtual());
    component.fecharFicha();
    component.selecionarCliente(component.clientesGrid()[0]);
    expect(component.imagemAtual()).toBe(component.clientesGrid()[0].imagemUrl);
  });
});
