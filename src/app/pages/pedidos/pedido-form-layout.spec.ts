import { registerLocaleData } from '@angular/common';
import localePtBr from '@angular/common/locales/pt';
import { ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import type { ICellRendererParams } from 'ag-grid-community';
import { vi } from 'vitest';
import { PedidoItensGrid } from '../../components/pedido-itens-grid/pedido-itens-grid';
import { Pedidos as Pedido } from '../../models/pedidos.model';
import { Pedidos } from './pedidos';
import { configurarPedidosTeste } from './pedidosTeste.fixture';

registerLocaleData(localePtBr, 'pt-BR');

describe('Order form layout', () => {
  let component: Pedidos;
  let fixture: ComponentFixture<Pedidos>;

  beforeEach(async () => {
    ({ component, fixture } = await configurarPedidosTeste());
  });

  it(
    'shows only the emission date and right-aligns the half-width order value field',
    () => {
      component.novoPedido();
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('#dataAtual')).toBeNull();
      expect(fixture.nativeElement.querySelector('#dataEmis')).not.toBeNull();
      expect(
        fixture.nativeElement.querySelector('label[for="valorPedido"]')?.textContent.trim(),
      ).toBe('Valor do Pedido:');

      const campoValor = fixture.nativeElement.querySelector(
        '.campo-valor-pedido',
      ) as HTMLElement | null;
      const inputValor = fixture.nativeElement.querySelector(
        '#valorPedido',
      ) as HTMLInputElement | null;

      expect(campoValor).not.toBeNull();
      expect(inputValor).not.toBeNull();
      if (!campoValor || !inputValor) {
        throw new Error('The order value field should be present.');
      }

      const labelValor = campoValor.querySelector('label');
      expect(labelValor).not.toBeNull();
      if (!labelValor) {
        throw new Error('The order value field should have a label.');
      }

      expect(getComputedStyle(campoValor).width).toBe('50%');
      expect(getComputedStyle(labelValor).textAlign).toBe('right');
      expect(getComputedStyle(inputValor).textAlign).toBe('right');
    },
  );

  it('places the selected order form between the orders and items grids', async () => {
    component.novoPedido();
    component.pedidoForm.patchValue({ clienteId: 1 });
    await component.vincularCliente();
    const pedido = component.pedidoSelecionado();
    if (!pedido) {
      throw new Error('The order was not created.');
    }

    component.selecionarPedido(pedido);
    fixture.detectChanges();

    const gradesLayout = fixture.nativeElement.querySelector('.grades-layout') as HTMLElement;
    const ordemDosPainels = Array.from(
      gradesLayout.querySelectorAll('.grade-pedidos-area, .ficha-panel, .itens-panel'),
    ).map((element) => {
      if (element.classList.contains('grade-pedidos-area')) {
        return 'pedidos';
      }
      return element.classList.contains('ficha-panel') ? 'ficha' : 'itens';
    });

    expect(ordemDosPainels).toEqual(['pedidos', 'ficha', 'itens']);
  });

  it('keeps the item grid visible when no order is selected', () => {
    fixture.detectChanges();

    expect(component.pedidoSelecionado()).toBeNull();
    expect(
      fixture.nativeElement.querySelector('.itens-panel app-pedido-itens-grid'),
    ).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain(
      'Selecione um pedido acima para visualizar seus itens.',
    );
  });

  it('keeps the loading overlay visible until the selected order grid updates', async () => {
    component.novoPedido();
    component.pedidoForm.patchValue({ clienteId: 1 });
    await component.vincularCliente();
    const pedido = component.pedidoSelecionado();
    if (!pedido) {
      throw new Error('The order was not created.');
    }

    component.selecionarPedidoNaGrid(pedido);
    fixture.detectChanges();

    expect(component.aguardeVisivel()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Aguarde...');

    const gradeItens = fixture.debugElement.query(By.directive(PedidoItensGrid))
      .componentInstance as PedidoItensGrid;
    gradeItens.aoAtualizarGrid();
    fixture.detectChanges();

    expect(component.aguardeVisivel()).toBe(false);
    expect(fixture.nativeElement.querySelector('.loading-overlay')).toBeNull();
  });

  it('hides the loading overlay after three seconds when the grid has not updated', async () => {
    component.novoPedido();
    component.pedidoForm.patchValue({ clienteId: 1 });
    await component.vincularCliente();
    const pedido = component.pedidosGrid()[0];

    const gridItens = fixture.debugElement.query(By.directive(PedidoItensGrid))
      .componentInstance as PedidoItensGrid;
    gridItens.aoAtualizarGrid();
    fixture.detectChanges();

    vi.useFakeTimers();
    try {
      component.novoPedido();
      component.selecionarPedidoNaGrid(pedido);
      fixture.detectChanges();

      expect(component.aguardeVisivel()).toBe(true);

      vi.advanceTimersByTime(3000);
      fixture.detectChanges();

      expect(component.aguardeVisivel()).toBe(false);
      expect(fixture.nativeElement.querySelector('.loading-overlay')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens the order form from the magnifying-glass action', async () => {
    component.novoPedido();
    component.pedidoForm.patchValue({ clienteId: 1 });
    await component.vincularCliente();
    const pedido = component.pedidosGrid()[0];
    component.fecharFicha();
    fixture.detectChanges();

    const acoes = component.colunasPedidos[component.colunasPedidos.length - 1];
    const renderizarAcoes = acoes.cellRenderer;
    if (typeof renderizarAcoes !== 'function') {
      throw new Error('The order actions renderer should be available.');
    }

    const botoesAcao = renderizarAcoes({
      data: pedido,
    } as unknown as ICellRendererParams<Pedido>) as HTMLElement;
    expect(
      Array.from(botoesAcao.querySelectorAll('button')).map((botao) =>
        botao.classList.contains('grid-row-action-edit')
          ? 'edit'
          : botao.classList.contains('grid-row-action-view')
            ? 'view'
            : 'delete',
      ),
    ).toEqual(['edit', 'view', 'delete']);
    const botaoAbrirFicha = botoesAcao.querySelector(
      'button[aria-label="Abrir ficha de pedido"]',
    ) as HTMLButtonElement | null;
    expect(botaoAbrirFicha).not.toBeNull();
    botaoAbrirFicha?.click();

    expect(component.fichaVisivel()).toBe(true);
    expect(component.pedidoSelecionado()).toEqual(pedido);
  });

  it('updates the item grid when navigating orders without opening the form', async () => {
    expect(component.selecaoLinha).toMatchObject({
      mode: 'singleRow',
      enableClickSelection: true,
    });

    component.novoPedido();
    component.pedidoForm.patchValue({ clienteId: 1 });
    await component.vincularCliente();
    const primeiroPedido = component.pedidosGrid()[0];

    component.novoPedido();
    component.pedidoForm.patchValue({ clienteId: 1 });
    await component.vincularCliente();
    const segundoPedido = component.pedidosGrid()[1];

    component.selecionarPedidoNaGrid(primeiroPedido);
    fixture.detectChanges();
    expect(component.fichaVisivel()).toBe(false);
    expect(
      fixture.nativeElement.querySelector('#itens-pedido-titulo')?.textContent,
    ).toContain(`#${primeiroPedido.id}`);

    component.selecionarPedidoNaGrid(segundoPedido);
    fixture.detectChanges();

    expect(component.fichaVisivel()).toBe(false);
    expect(component.pedidoSelecionado()).toEqual(segundoPedido);
    expect(component.catalogoPedidos.pedidoSelecionadoId()).toBe(segundoPedido.id);
    expect(
      fixture.nativeElement.querySelector('#itens-pedido-titulo')?.textContent,
    ).toContain(`#${segundoPedido.id}`);
  });
});
