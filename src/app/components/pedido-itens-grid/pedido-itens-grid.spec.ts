import { ComponentFixture, TestBed } from '@angular/core/testing';
import { computed, PLATFORM_ID, signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import { vi } from 'vitest';
import { ItensPedido } from '../../models/itensped.model';
import { Pedidos as Pedido } from '../../models/pedidos.model';
import { Produto } from '../../models/produtos.model';
import { PedidosCatalogoService } from '../../services/pedidos-catalogo.service';
import { ProdutosCatalogoService } from '../../services/produtos-catalogo.service';
import { indexarItensPedido } from '../../shared/pedidos-itens-index';
import { PedidoItensGrid } from './pedido-itens-grid';

describe('PedidoItensGrid', () => {
  let component: PedidoItensGrid;
  let fixture: ComponentFixture<PedidoItensGrid>;
  let itens: WritableSignal<ItensPedido[]>;
  let pedidos: WritableSignal<Pedido[]>;
  let excluirItemPedido: ReturnType<typeof vi.fn>;
  let erroSalvarPedido: Error | null;
  const produto = new Produto('12', 'Produto teste', 7.5, 5, 5, 'Un.', '0000000001');
  const pedido = new Pedido(7, 3, 0, new Date(2026, 0, 1), 0, 0);

  beforeEach(async () => {
    itens = signal<ItensPedido[]>([]);
    pedidos = signal<Pedido[]>([pedido]);
    erroSalvarPedido = null;
    const salvarPedido = async (pedidoAtualizado: Pedido) => {
      if (erroSalvarPedido) {
        const erro = erroSalvarPedido;
        erroSalvarPedido = null;
        throw erro;
      }
      pedidos.update((atuais) =>
        atuais.map((atual) =>
          atual.id === pedidoAtualizado.id ? pedidoAtualizado : atual,
        ),
      );
      return pedidoAtualizado;
    };
    excluirItemPedido = vi.fn(async (id: number) => {
      itens.update((atuais) => atuais.filter((item) => item.id !== id));
    });

    const catalogoPedidos = {
      pedidos: pedidos.asReadonly(),
      itensPedidos: itens.asReadonly(),
      itensPorPedido: computed(() => indexarItensPedido(itens()).porPedido),
      itensLoading: signal(false).asReadonly(),
      itensError: signal('').asReadonly(),
      salvarPedido,
      salvarItemPedido: vi.fn(async (item: ItensPedido) => {
        const salvo = new ItensPedido(
          item.id || itens().reduce((maiorId, atual) => Math.max(maiorId, atual.id), 0) + 1,
          item.pedidoId,
          item.produtoId,
          item.Quant,
          item.precoUnit,
          item.subTotal,
          item.desconto,
          item.codCliente,
          item.produtoNome,
        );
        itens.update((atuais) =>
          atuais.some((atual) => atual.id === salvo.id)
            ? atuais.map((atual) => atual.id === salvo.id ? salvo : atual)
            : [...atuais, salvo],
        );
        return salvo;
      }),
      excluirItemPedido,
    };

    const catalogoProdutos = {
      produtos: signal<Produto[]>([produto]).asReadonly(),
      loading: signal(false).asReadonly(),
      error: signal('').asReadonly(),
    };

    await TestBed.configureTestingModule({
      imports: [PedidoItensGrid],
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: PedidosCatalogoService, useValue: catalogoPedidos },
        { provide: ProdutosCatalogoService, useValue: catalogoProdutos },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PedidoItensGrid);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('pedidoId', pedido.id);
    fixture.componentRef.setInput('permitirEdicao', true);
    fixture.detectChanges();
  });

  it('only lists items linked to the selected order', () => {
    const itemDoPedido = new ItensPedido(1, pedido.id, Number(produto.id), 1, 7.5, 7.5, 0, pedido.clienteId);
    const itemDeOutroPedido = new ItensPedido(2, 99, Number(produto.id), 1, 7.5, 7.5, 0, 9);
    itens.set([itemDoPedido, itemDeOutroPedido]);
    fixture.detectChanges();

    expect(component.itens()).toEqual([itemDoPedido]);
  });

  it('adds an item through the embedded form and updates the linked order total', async () => {
    const pedidoAtualizado: Pedido[] = [];
    component.pedidoAtualizado.subscribe((atualizado) => pedidoAtualizado.push(atualizado));

    const botaoAbrir = fixture.nativeElement.querySelector(
      '.formulario-itens-header button',
    ) as HTMLButtonElement;
    botaoAbrir.click();
    fixture.detectChanges();

    const botaoProduto = fixture.nativeElement.querySelector(
      '.produto-opcao',
    ) as HTMLButtonElement;
    expect(botaoProduto).not.toBeNull();
    botaoProduto.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#produto-quantidade')).not.toBeNull();
    component.itemForm.controls.quantidade.setValue(2);
    component.itemForm.controls.desconto.setValue(2);
    fixture.detectChanges();
    expect(component.subtotalAtual()).toBe(13);

    await component.adicionarItem();

    expect(component.itens()).toMatchObject([
      {
        pedidoId: pedido.id,
        produtoId: Number(produto.id),
        Quant: 2,
        desconto: 2,
        subTotal: 13,
      },
    ]);
    expect(pedidos()[0].valorPedido).toBe(13);
    expect(pedidoAtualizado[0].valorPedido).toBe(13);
  });

  it('updates an existing item without creating a duplicate row', async () => {
    const item = new ItensPedido(4, pedido.id, Number(produto.id), 1, 7.5, 7.5, 0, pedido.clienteId);
    itens.set([item]);
    fixture.detectChanges();

    component.editarItem(item);
    component.itemForm.controls.quantidade.setValue(3);
    await component.adicionarItem();

    expect(component.itens()).toHaveLength(1);
    expect(component.itens()[0]).toMatchObject({
      id: item.id,
      Quant: 3,
      subTotal: 22.5,
    });
    expect(pedidos()[0].valorPedido).toBe(22.5);
  });

  it('deletes an item and recalculates the linked order total', async () => {
    const item = new ItensPedido(4, pedido.id, Number(produto.id), 2, 7.5, 15, 0, pedido.clienteId);
    itens.set([item]);
    const confirmacao = vi.spyOn(globalThis, 'confirm').mockReturnValue(true);

    try {
      await component.confirmarExclusaoItem(item);

      expect(confirmacao).toHaveBeenCalledWith('Deseja excluir o item?');
      expect(excluirItemPedido).toHaveBeenCalledWith(item.id);
      expect(component.itens()).toEqual([]);
      expect(pedidos()[0].valorPedido).toBe(0);
    } finally {
      confirmacao.mockRestore();
    }
  });

  it('keeps a saved item editable and supports retrying a failed order total update', async () => {
    erroSalvarPedido = new Error('Falha ao atualizar pedido.');
    component.itemForm.controls.produtoId.setValue(Number(produto.id));
    component.sincronizarProdutoSelecionado();
    component.itemForm.controls.quantidade.setValue(1);

    await component.adicionarItem();

    expect(component.itens()).toHaveLength(1);
    expect(component.itemEmEdicao()?.id).toBe(component.itens()[0].id);
    expect(component.erro()).toContain('Item salvo');
    expect(component.totalPedidoPendente()).toBe(true);

    await component.adicionarItem();

    expect(component.itens()).toHaveLength(1);
    expect(pedidos()[0].valorPedido).toBe(7.5);
    expect(component.itemEmEdicao()).toBeNull();
    expect(component.erro()).toBe('');
  });
});


