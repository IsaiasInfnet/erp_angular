import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { AgGridAngular } from 'ag-grid-angular';
import type { ColDef, GetRowIdParams } from 'ag-grid-community';
import { themeQuartz } from '../../ag-grid-setup';
import { ItensPedido } from '../../models/itensped.model';
import { Pedidos as Pedido } from '../../models/pedidos.model';
import { Produto } from '../../models/produtos.model';
import { firebaseErrorMessage } from '../../shared/firebase-error';
import { formatarMoedaBRL } from '../../shared/formatadores';
import { gridRowActions } from '../../shared/grid-row-actions';
import { PedidosCatalogoService } from '../../services/pedidos-catalogo.service';
import { ProdutosCatalogoService } from '../../services/produtos-catalogo.service';

@Component({  
  selector: 'app-pedido-itens-grid',
  imports: [AgGridAngular, ReactiveFormsModule],
  templateUrl: './pedido-itens-grid.html',
  styleUrl: './pedido-itens-grid.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PedidoItensGrid {
  readonly pedidoId = input<number | null>(null);
  readonly permitirEdicao = input(false);
  readonly pedidoAtualizado = output<Pedido>();
  readonly gridAtualizada = output<number | null>();

  readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly theme = themeQuartz;

  private readonly catalogoPedidos = inject(PedidosCatalogoService);
  private readonly catalogoProdutos = inject(ProdutosCatalogoService);

  readonly produtos = this.catalogoProdutos.produtos;
  readonly produtosLoading = this.catalogoProdutos.loading;
  readonly produtosError = this.catalogoProdutos.error;
  readonly itensLoading = this.catalogoPedidos.itensLoading;
  readonly itensError = this.catalogoPedidos.itensError;


  // =====================================================
  // PAINEL DE PRODUTOS
  // =====================================================

  abrirPainelProdutos(): void {
    if (
      !this.permitirEdicao() ||
      this.salvando() ||
      this.produtosLoading() ||
      this.itensLoading() ||
      !!this.produtosError()
    ) {
      return;
    }

    // Abre ou fecha o painel.
    this.painelProdutosAberto.update(aberto => !aberto);
  }

  fecharPainelProdutos(): void {
    this.painelProdutosAberto.set(false);
  }

  // =====================================================
  // SELEÇÃO DE PRODUTO
  // =====================================================

  selecionarProduto(produto: Produto): void {
    if (
      !this.permitirEdicao() ||
      this.salvando() ||
      this.itensLoading()
    ) {
      return;
    }

    const editando = this.itemEmEdicao() !== null;

    // Atualiza o ID sem provocar uma segunda atualização
    // pelo valueChanges.
    this.itemForm.controls.produtoId.setValue(
      Number(produto.id),
      { emitEvent: false }
    );

    this.produtoSelecionado.set(produto);

    // Ao incluir, solicita uma nova quantidade.
    // Ao editar, preserva os valores já informados.
    if (!editando) {
      this.itemForm.controls.quantidade.reset(null);
      this.itemForm.controls.desconto.setValue(0);
    }

    this.itemForm.controls.produtoId.markAsDirty();

    this.painelProdutosAberto.set(false);
  }


  readonly itens = computed(() => {
    const pedidoId = this.pedidoId();
    const itensDoPedido =
      pedidoId === null
        ? undefined
        : this.catalogoPedidos.itensPorPedido().get(pedidoId);
    return itensDoPedido ? [...itensDoPedido] : [];
  });
  readonly rotuloContagemItens = computed(() => {
    const quantidade = this.itens().length;
    return quantidade === 1
      ? '1 item cadastrado'
      : `${quantidade} itens cadastrados`;
  });
  readonly produtoSelecionado = signal<Produto | null>(null);
  
  readonly itemEmEdicao = signal<ItensPedido | null>(null);
  readonly salvando = signal(false);
  readonly erro = signal('');
  readonly totalPedidoPendente = signal(false);
  
  readonly painelProdutosAberto = signal(false);  

  readonly itemForm = new FormGroup({
    produtoId: new FormControl<number | null>(null, Validators.required),
    quantidade: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(0.001),
    ]),
    desconto: new FormControl<number | null>(0, [
      Validators.required,
      Validators.min(0),
    ]),
  });

  readonly selecaoLinha = computed(() => ({
    mode: 'singleRow' as const,
    enableClickSelection: this.permitirEdicao(),
  }));

  readonly colunas = computed<ColDef<ItensPedido>[]>(() => {
    const colunas: ColDef<ItensPedido>[] = [
      { field: 'id', headerName: 'ID do item' },
      { field: 'pedidoId', headerName: 'ID do pedido' },
      { field: 'produtoNome', headerName: 'Produto', minWidth: 180 },
      { field: 'produtoId', headerName: 'ID do produto' },
      { field: 'Quant', headerName: 'Quantidade' },
      {
        field: 'precoUnit',
        headerName: 'Preço unitário',
        valueFormatter: (params) => this.formatarMoeda(params.value),
      },
      {
        field: 'desconto',
        headerName: 'Desconto',
        valueFormatter: (params) => this.formatarMoeda(params.value),
      },
      {
        field: 'subTotal',
        headerName: 'Subtotal',
        valueFormatter: (params) => this.formatarMoeda(params.value),
      },
      { field: 'codCliente', headerName: 'ID do cliente' },
    ];

    if (this.permitirEdicao()) {
      colunas.push(
        gridRowActions<ItensPedido>(
          'item do pedido',
          (item) => this.editarItem(item),
          (item) => this.confirmarExclusaoItem(item),
        ),
      );
    }

    return colunas;
  });

  readonly definicaoPadrao: ColDef<ItensPedido> = {
    sortable: true,
    filter: true,
    resizable: true,
    flex: 1,
    minWidth: 120,
  };

  constructor() {
    effect(() => {
      const item = this.itemEmEdicao();
      const produtos = this.produtos();

      if (!item) {
        return;
      }

      const produtoId = this.itemForm.controls.produtoId.value;
      this.produtoSelecionado.set(
        produtos.find((produto) => Number(produto.id) === produtoId) ?? null,
      );
    });
  }

  readonly getRowId = (params: GetRowIdParams<ItensPedido>): string =>
    `${params.data.pedidoId}:${params.data.id}`;

  aoAtualizarGrid(): void {
    this.gridAtualizada.emit(this.pedidoId());
  }

  sincronizarProdutoSelecionado(): void {
    if (
      !this.permitirEdicao() ||
      this.salvando() ||
      this.itensLoading() ||
      this.produtosLoading()
    ) {
      return;
    }

    const produtoId = this.itemForm.controls.produtoId.value;
    const produto = this.produtos().find((atual) => Number(atual.id) === produtoId);

    this.produtoSelecionado.set(produto ?? null);

    if (!this.itemEmEdicao()) {
      this.itemForm.controls.quantidade.reset(null);
      this.itemForm.controls.desconto.reset(0);
    }
  }

  subtotalAtual(): number | null {
    const produto = this.produtoSelecionado();
    const quantidade = this.itemForm.controls.quantidade.value;
    const desconto = this.itemForm.controls.desconto.value;

    if (
      !produto ||
      quantidade === null ||
      desconto === null ||
      !Number.isFinite(quantidade) ||
      !Number.isFinite(desconto) ||
      quantidade <= 0 ||
      desconto < 0 ||
      this.descontoMaiorQueTotal()
    ) {
      return null;
    }

    const totalBruto = produto.preco * quantidade;
    return Math.round((totalBruto - desconto + Number.EPSILON) * 100) / 100;
  }

  descontoMaiorQueTotal(): boolean {
    const produto = this.produtoSelecionado();
    const quantidade = this.itemForm.controls.quantidade.value;
    const desconto = this.itemForm.controls.desconto.value;

    if (
      !produto ||
      quantidade === null ||
      desconto === null ||
      !Number.isFinite(quantidade) ||
      !Number.isFinite(desconto) ||
      quantidade <= 0
    ) {
      return false;
    }

    const totalBruto = Math.round(
      (produto.preco * quantidade + Number.EPSILON) * 100,
    ) / 100;
    return desconto > totalBruto;
  }

async adicionarItem(): Promise<void> {
  const pedidoId = this.pedidoId();
  if (pedidoId === null) {
    this.erro.set('Selecione um pedido antes de incluir ou alterar itens.');
    return;
  }

  if (
    !this.permitirEdicao() ||
    this.salvando() ||
    this.itensLoading() ||
    this.produtosLoading()
  ) {
    return;
  }

  if (this.itemForm.invalid) {
    this.itemForm.markAllAsTouched();
    return;
  }

  const produto = this.produtoSelecionado();
  const pedido = this.buscarPedido(pedidoId);
  const quantidade = this.itemForm.controls.quantidade.value;
  const desconto = this.itemForm.controls.desconto.value;
  const subtotal = this.subtotalAtual();
  const produtoId = produto ? Number(produto.id) : Number.NaN;

  if (!pedido) {
    this.erro.set('O pedido selecionado não foi encontrado.');
    return;
  }

  if (
    !produto ||
    !Number.isSafeInteger(produtoId) ||
    produtoId <= 0 ||
    quantidade === null ||
    desconto === null ||
    subtotal === null
  ) {
    this.erro.set('Selecione um produto e informe uma quantidade e um desconto válidos.');
    return;
  }

  const itemExistente = this.itemEmEdicao();
  const item = new ItensPedido(
    itemExistente?.id ?? 0,
    pedidoId,
    produtoId,
    quantidade,
    produto.preco,
    subtotal,
    desconto,
    pedido.clienteId,
    String(produto.nome),
  );

  this.erro.set('');
  this.salvando.set(true);
  let itemSalvo = false;

  try {
    const salvo = await this.catalogoPedidos.salvarItemPedido(item);
    itemSalvo = true;
    this.itemEmEdicao.set(salvo);

    const itensAtuais = this.itens();
    const itensAtualizados = itensAtuais.some((atual) => atual.id === salvo.id)
      ? itensAtuais.map((atual) => (atual.id === salvo.id ? salvo : atual))
      : [...itensAtuais, salvo];
    const pedidoAtualizado = await this.salvarTotalPedido(pedido, itensAtualizados);

    this.pedidoAtualizado.emit(pedidoAtualizado);
    this.totalPedidoPendente.set(false);
    this.limparFormulario();
  } catch (error: unknown) {
    if (itemSalvo) {
      this.totalPedidoPendente.set(true);
      this.erro.set(
        `Item salvo, mas não foi possível atualizar o total do pedido: ${firebaseErrorMessage(error)}`,
      );
    } else {
      this.erro.set(firebaseErrorMessage(error));
    }
  } finally {
    this.salvando.set(false);
  }
}


editarItem(item: ItensPedido): void {
  const pedidoId = this.pedidoId();
  if (
    !this.permitirEdicao() ||
    this.salvando() ||
    pedidoId === null ||
    item.pedidoId !== pedidoId
  ) {
    return;
  }

  this.erro.set('');
  this.painelProdutosAberto.set(false);

  this.itemEmEdicao.set(item);

  this.itemForm.setValue({
    produtoId: item.produtoId,
    quantidade: item.Quant,
    desconto: item.desconto,
  });

  this.produtoSelecionado.set(
    this.produtos().find(
      produto => Number(produto.id) === item.produtoId
    ) ?? null
  );

  this.itemForm.markAsPristine();
  this.itemForm.markAsUntouched();
}

  cancelarEdicao(): void {
    if (!this.salvando()) {
      this.limparFormulario();
    }
  }

  selecionarLinha(itens: ItensPedido[]): void {
    const item = itens[0];
    if (item) {
      this.editarItem(item);
    }
  }

  async confirmarExclusaoItem(item: ItensPedido): Promise<void> {
    const pedidoId = this.pedidoId();
    if (
      !this.permitirEdicao() ||
      this.salvando() ||
      pedidoId === null ||
      item.pedidoId !== pedidoId ||
      !globalThis.confirm('Deseja excluir o item?')
    ) {
      return;
    }

    const pedido = this.buscarPedido();
    if (!pedido) {
      this.erro.set('O pedido selecionado não foi encontrado.');
      return;
    }

    this.erro.set('');
    this.salvando.set(true);
    let itemExcluido = false;

    try {
      await this.catalogoPedidos.excluirItemPedido(item.id);
      itemExcluido = true;

      if (this.itemEmEdicao()?.id === item.id) {
        this.limparFormulario();
      }

      const pedidoAtualizado = await this.salvarTotalPedido(pedido);
      this.pedidoAtualizado.emit(pedidoAtualizado);
      this.totalPedidoPendente.set(false);
    } catch (error: unknown) {
      if (itemExcluido) {
        this.totalPedidoPendente.set(true);
        this.erro.set(
          `Item excluído, mas não foi possível atualizar o total do pedido: ${firebaseErrorMessage(error)}`,
        );
      } else {
        this.erro.set(firebaseErrorMessage(error));
      }
    } finally {
      this.salvando.set(false);
    }
  }

  async recalcularTotalPedido(): Promise<void> {
    if (!this.permitirEdicao() || this.salvando()) {
      return;
    }

    const pedido = this.buscarPedido();
    if (!pedido) {
      this.erro.set('O pedido selecionado não foi encontrado.');
      return;
    }

    this.salvando.set(true);
    this.erro.set('');

    try {
      const pedidoAtualizado = await this.salvarTotalPedido(pedido);
      this.pedidoAtualizado.emit(pedidoAtualizado);
      this.totalPedidoPendente.set(false);
    } catch (error: unknown) {
      this.erro.set(firebaseErrorMessage(error));
    } finally {
      this.salvando.set(false);
    }
  }

  formatarMoeda(valor: number | null): string {
    return formatarMoedaBRL(valor);
  }

  private buscarPedido(
    pedidoId: number | null = this.pedidoId(),
  ): Pedido | undefined {
    if (pedidoId === null) {
      return undefined;
    }

    return this.catalogoPedidos
      .pedidos()
      .find((pedido) => pedido.id === pedidoId);
  }



private async salvarTotalPedido(
  pedido: Pedido,
  itens: readonly ItensPedido[] = this.itens()
): Promise<Pedido> {

  const valorPedido = itens.reduce(
    (total, item) =>
      total + Number(item.subTotal),
    0
  );

  const totalArredondado = Math.round(
    (valorPedido + Number.EPSILON) * 100
  ) / 100;

  const atualizado = new Pedido(
    pedido.id,
    pedido.clienteId,
    totalArredondado,
    pedido.dataEmis,
    pedido.formapgto,
    pedido.tipoPedido,
  );

  return this.catalogoPedidos.salvarPedido(atualizado);
}



private limparFormulario(): void {

  this.itemEmEdicao.set(null);

  this.itemForm.reset({
    produtoId: null,
    quantidade: null,
    desconto: 0,
  });

  this.itemForm.markAsPristine();
  this.itemForm.markAsUntouched();

  this.produtoSelecionado.set(null);
  this.painelProdutosAberto.set(false);
}
}
