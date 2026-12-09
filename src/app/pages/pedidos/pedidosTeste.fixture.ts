import { ComponentFixture, TestBed } from '@angular/core/testing';
import { computed, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { Cliente } from '../../models/clientes.model';
import { ItensPedido } from '../../models/itensped.model';
import { Pedidos as Pedido } from '../../models/pedidos.model';
import { Produto } from '../../models/produtos.model';
import { ClientesCatalogoService } from '../../services/clientes-catalogo.service';
import { PedidosCatalogoService } from '../../services/pedidos-catalogo.service';
import { ProdutosCatalogoService } from '../../services/produtos-catalogo.service';
import { PedidosWorkflowService } from '../../services/pedidos-workflow.service';
import { indexarItensPedido } from '../../shared/pedidos-itens-index';
import { Pedidos } from './pedidos';

export const clientePedidoTeste = new Cliente(
  1,
  'Cliente de teste',
  'teste@example.com',
  '',
  '',
  '',
  new Date(),
);

export const produtoPedidoTeste = new Produto(
  '12',
  'Produto teste',
  7.5,
  5,
  5,
  'Un.',
  '0000000001',
);

export async function configurarPedidosTeste(): Promise<{
  component: Pedidos;
  fixture: ComponentFixture<Pedidos>;
}> {
  const clientes = signal<Cliente[]>([]);
  const produtos = signal<Produto[]>([]);
  const pedidos = signal<Pedido[]>([]);
  const itensPedidos = signal<ItensPedido[]>([]);
  const pedidoSelecionadoId = signal<number | null>(null);
  const catalogoClientes = {
    clientes: clientes.asReadonly(),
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
  };
  const catalogoProdutos = {
    produtos: produtos.asReadonly(),
    loading: signal(false).asReadonly(),
    error: signal('').asReadonly(),
    salvar: async (produto: Produto) => {
      produtos.update((atuais) =>
        atuais.some((atual) => atual.id === produto.id)
          ? atuais.map((atual) => atual.id === produto.id ? produto : atual)
          : [...atuais, produto],
      );
      return produto;
    },
  };
  const catalogoPedidos = {
    pedidos: pedidos.asReadonly(),
    itensPedidos: itensPedidos.asReadonly(),
    itensPorPedido: computed(() => indexarItensPedido(itensPedidos()).porPedido),
    pedidoSelecionadoId: pedidoSelecionadoId.asReadonly(),
    loading: signal(false).asReadonly(),
    itensLoading: signal(false).asReadonly(),
    error: signal('').asReadonly(),
    itensError: signal('').asReadonly(),
    selecionarPedido: (id: number | null) => pedidoSelecionadoId.set(id),
    salvarPedido: async (pedido: Pedido) => {
      const id = pedido.id || pedidos().reduce(
        (maiorId, atual) => Math.max(maiorId, atual.id),
        0,
      ) + 1;
      const salvo = new Pedido(
        id,
        pedido.clienteId,
        pedido.valorPedido,
        pedido.dataEmis,
        pedido.formapgto,
        pedido.tipoPedido,
      );
      pedidos.update((atuais) =>
        atuais.some((atual) => atual.id === salvo.id)
          ? atuais.map((atual) => atual.id === salvo.id ? salvo : atual)
          : [...atuais, salvo],
      );
      return salvo;
    },
    excluirPedido: async (pedido: Pedido) => {
      pedidos.update((atuais) => atuais.filter((atual) => atual.id !== pedido.id));
      itensPedidos.update((atuais) => atuais.filter((item) => item.pedidoId !== pedido.id));
      if (pedidoSelecionadoId() === pedido.id) {
        pedidoSelecionadoId.set(null);
      }
    },
    salvarItemPedido: async (item: ItensPedido) => {
      const id = item.id || itensPedidos().reduce(
        (maiorId, atual) => Math.max(maiorId, atual.id),
        0,
      ) + 1;
      const salvo = new ItensPedido(
        id,
        item.pedidoId,
        item.produtoId,
        item.Quant,
        item.precoUnit,
        item.subTotal,
        item.desconto,
        item.codCliente,
        item.produtoNome,
      );
      itensPedidos.update((atuais) =>
        atuais.some((atual) => atual.id === salvo.id)
          ? atuais.map((atual) => atual.id === salvo.id ? salvo : atual)
          : [...atuais, salvo],
      );
      return salvo;
    },
    excluirItemPedido: async (id: number) =>
      itensPedidos.update((atuais) => atuais.filter((item) => item.id !== id)),
  };

  await TestBed.configureTestingModule({
    imports: [Pedidos],
    providers: [
      provideRouter([]),
      { provide: ClientesCatalogoService, useValue: catalogoClientes },
      { provide: ProdutosCatalogoService, useValue: catalogoProdutos },
      { provide: PedidosCatalogoService, useValue: catalogoPedidos },
      {
        provide: PedidosWorkflowService,
        useValue: {
          pedidos: signal(new Map()).asReadonly(),
          loading: signal(false).asReadonly(),
          error: signal('').asReadonly(),
        },
      },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(Pedidos);
  const component = fixture.componentInstance;
  await TestBed.inject(ClientesCatalogoService).salvar(clientePedidoTeste);
  await fixture.whenStable();
  return { component, fixture };
}
