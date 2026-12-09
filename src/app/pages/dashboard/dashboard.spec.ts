import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';

import { Dashboard } from './dashboard';
import { PedidosCatalogoService } from '../../services/pedidos-catalogo.service';
import { ClientesCatalogoService } from '../../services/clientes-catalogo.service';
import { ProdutosCatalogoService } from '../../services/produtos-catalogo.service';
import { Pedidos } from '../../models/pedidos.model';
import { Cliente } from '../../models/clientes.model';
import { Produto } from '../../models/produtos.model';

describe('Dashboard', () => {
  let component: Dashboard;
  let fixture: ComponentFixture<Dashboard>;
  const catalogoPedidos = {
    pedidos: signal<Pedidos[]>([]),
    loading: signal(false),
    error: signal(''),
  };
  const catalogoClientes = {
    clientes: signal<Cliente[]>([]),
    loading: signal(false),
    error: signal(''),
  };
  const catalogoProdutos = {
    produtos: signal<Produto[]>([]),
    loading: signal(false),
    error: signal(''),
  };

  beforeEach(async () => {
    catalogoPedidos.pedidos.set([]);
    catalogoPedidos.loading.set(false);
    catalogoPedidos.error.set('');
    catalogoClientes.clientes.set([]);
    catalogoClientes.loading.set(false);
    catalogoClientes.error.set('');
    catalogoProdutos.produtos.set([]);
    catalogoProdutos.loading.set(false);
    catalogoProdutos.error.set('');

    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        { provide: PedidosCatalogoService, useValue: catalogoPedidos },
        { provide: ClientesCatalogoService, useValue: catalogoClientes },
        { provide: ProdutosCatalogoService, useValue: catalogoProdutos },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('calculates the dashboard indicators from the catalog data', () => {
    catalogoPedidos.pedidos.set([
      new Pedidos(1, 1, 1200.5, new Date(), 1, 1),
      new Pedidos(2, 1, 34.25, new Date(), 1, 1),
    ]);
    catalogoClientes.clientes.set([
      new Cliente(1, 'Cliente 1', '', '', '', '', new Date()),
      new Cliente(2, 'Cliente 2', '', '', '', '', new Date()),
      new Cliente(3, 'Cliente 3', '', '', '', '', new Date()),
    ]);
    catalogoProdutos.produtos.set([
      new Produto('1', 'Produto 1', 10, 5, 1, 'un', ''),
      new Produto('2', 'Produto 2', 20, 10, 2, 'un', ''),
      new Produto('3', 'Produto 3', 30, 15, 3, 'un', ''),
      new Produto('4', 'Produto 4', 40, 20, 4, 'un', ''),
    ]);

    const indicadores = component.indicadores();

    expect(indicadores.map(({ titulo, valor }) => [titulo, valor])).toEqual([
      ['Pedidos', '2'],
      ['Faturamento', expect.stringContaining('1.234,75')],
      ['Clientes', '3'],
      ['Produtos', '4'],
    ]);
  });

  it('shows loading and errors instead of presenting incomplete totals', () => {
    catalogoPedidos.loading.set(true);
    catalogoClientes.error.set('Falha ao carregar clientes.');

    const indicadores = component.indicadores();

    expect(indicadores[0].valor).toBe('Carregando...');
    expect(indicadores[2].valor).toBe('—');
    expect(indicadores[2].status).toBe('Falha ao carregar clientes.');
  });

  it('does not render the removed order summary or activity panels', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.painel-resumo')).toBeNull();
    expect(fixture.nativeElement.querySelector('.painel-pedidos')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Acompanhamento');
    expect(fixture.nativeElement.textContent).not.toContain('Atividade');
  });
});
