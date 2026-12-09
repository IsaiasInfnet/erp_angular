
import { CurrencyPipe, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  effect,
  inject,
  PLATFORM_ID,
  signal,
  viewChild,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { AgGridAngular } from 'ag-grid-angular';
import type { ColDef } from 'ag-grid-community';
import { RouterLink } from '@angular/router';

import { themeQuartz } from '../../ag-grid-setup';
import { Pedidos as Pedido } from '../../models/pedidos.model';
import { ClientesCatalogoService } from '../../services/clientes-catalogo.service';
import { PedidosCatalogoService } from '../../services/pedidos-catalogo.service';
import { PedidosWorkflowService } from '../../services/pedidos-workflow.service';
import { PedidoItensGrid } from '../../components/pedido-itens-grid/pedido-itens-grid';
import { firebaseErrorMessage } from '../../shared/firebase-error';
import { formatarMoedaBRL } from '../../shared/formatadores';
import { gridRowActions } from '../../shared/grid-row-actions';
import { formatarDataHoraLocal } from './pedido-data.utils';
import { RecursosPedido } from './recursos_pedido';

@Component({
  selector: 'app-pedidos',
  imports: [  
    AgGridAngular,
    CurrencyPipe,
    PedidoItensGrid,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './pedidos.html',
  styleUrl: './pedidos.css',
  providers: [RecursosPedido],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Pedidos {
  private readonly duracaoMaximaLoadingMs = 3000;

  readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly catalogoClientes = inject(ClientesCatalogoService);
  readonly recursosPedido = inject(RecursosPedido);

  readonly catalogoPedidos = inject(PedidosCatalogoService);
  readonly workflowPedidos = inject(PedidosWorkflowService);

  readonly areaGradePedidos = viewChild<ElementRef<HTMLElement>>('areaGradePedidos');

  readonly gridTheme = themeQuartz;

  readonly pedidosGrid = this.catalogoPedidos.pedidos;

  readonly alturaGridPedidos = this.recursosPedido.alturaGridPedidos;

  readonly pedidoSelecionado = signal<Pedido | null>(
    this.pedidosGrid().find(
      (pedido) => pedido.id === this.catalogoPedidos.pedidoSelecionadoId(),
    ) ?? null,
  );

  readonly itensGridAtualizadosPedidoId = signal<number | null>(null);
  readonly fichaVisivel = signal(false);
  readonly erroPersistencia = this.recursosPedido.erroPersistencia;
  readonly dadosPedidosProntos = computed(() => {
    const pedidoId = this.pedidoSelecionado()?.id ?? null;
    const firebaseCarregando =
      this.catalogoPedidos.loading() ||
      this.catalogoPedidos.itensLoading() ||
      this.workflowPedidos.loading();

    return (
      !firebaseCarregando &&
      (pedidoId === null || this.itensGridAtualizadosPedidoId() === pedidoId)
    );
  });
  readonly aguardeVisivel = signal(false);

  readonly clientes = this.catalogoClientes.clientes;

  readonly selecaoLinha = {
    mode: 'singleRow' as const,
    enableClickSelection: true,
  };

  // Definição das colunas do AG Grid.
  readonly colunasPedidos: ColDef<Pedido>[] = [
    {
      field: 'id',
      headerName: 'ID',
    },
    {
      field: 'clienteId',
      headerName: 'ID do cliente',
    },
    {
      field: 'valorPedido',
      headerName: 'Valor do pedido (R$)',
      valueFormatter: (params) => formatarMoedaBRL(Number(params.value)),
    },
    {
      field: 'dataEmis',
      headerName: 'Data de emissão',
      valueFormatter: (params) =>
        params.value instanceof Date
          ? this.formatarDataEmissao(params.value)
          : '',
    },
    gridRowActions<Pedido>(
      'pedido',
      (pedido) => this.selecionarPedido(pedido),
      (pedido) => this.confirmarExclusaoPedido(pedido),
      (pedido) => this.selecionarPedido(pedido),
    ),
  ];

  readonly definicaoPadraoColunas: ColDef<Pedido> = {
    sortable: true,
    filter: true,
    resizable: true,
    flex: 1,
    minWidth: 120,
  };

  // Verifica se o pedido pode ser alterado conforme o workflow.
  readonly pedidoEditavel = computed(() => {
    const pedido = this.pedidoSelecionado();

    if (!pedido) {
      return true;
    }

    if (this.workflowPedidos.loading() || this.workflowPedidos.error()) {
      return false;
    }

    const etapa =
      this.workflowPedidos.pedidos().get(pedido.id)?.etapa ?? 'criado';

    return etapa === 'criado' || etapa === 'em_analise';
  });

  readonly pedidoForm = this.recursosPedido.pedidoForm;
  readonly clienteVinculado = this.recursosPedido.clienteVinculado;

  constructor() {
    effect((onCleanup) => {
      const pedidoId = this.pedidoSelecionado()?.id ?? null;
      const dadosProntos = this.dadosPedidosProntos();

      if (dadosProntos || !this.isBrowser) {
        this.aguardeVisivel.set(false);
        return;
      }

      this.aguardeVisivel.set(true);
      const timeout = globalThis.setTimeout(
        () => {
          if ((this.pedidoSelecionado()?.id ?? null) === pedidoId) {
            this.aguardeVisivel.set(false);
          }
        },
        this.duracaoMaximaLoadingMs,
      );
      onCleanup(() => globalThis.clearTimeout(timeout));
    });
  }

  // Retorna a altura atual da grade de pedidos.
  alturaAtualGridPedidos(): number {
    return this.recursosPedido.alturaAtualGridPedidos(
      this.areaGradePedidos()?.nativeElement ?? null,
    );
  }

  // Calcula a altura máxima da grade.
  alturaMaximaGridPedidos(): number {
    return this.recursosPedido.alturaMaximaGridPedidos();
  }

  // Inicia o redimensionamento das grades.
  iniciarRedimensionamento(event: PointerEvent): void {
    this.recursosPedido.iniciarRedimensionamento(
      event,
      this.alturaAtualGridPedidos(),
    );
  }

  // Executa o redimensionamento das grades.
  redimensionarGrades(event: PointerEvent): void {
    this.recursosPedido.redimensionarGrades(event);
  }

  // Finaliza o redimensionamento.
  finalizarRedimensionamento(event: PointerEvent): void {
    this.recursosPedido.finalizarRedimensionamento(event);
  }

  // Permite redimensionar as grades pelo teclado.
  redimensionarPeloTeclado(event: KeyboardEvent): void {
    this.recursosPedido.redimensionarPeloTeclado(
      event,
      this.alturaAtualGridPedidos(),
    );
  }

  // Cria um novo pedido com data e hora atuais.
  novoPedido(): void {
    const dataAtual = formatarDataHoraLocal(new Date());

    this.pedidoSelecionado.set(null);
    this.itensGridAtualizadosPedidoId.set(null);
    this.catalogoPedidos.selecionarPedido(null);

    this.clienteVinculado.set(null);

    this.pedidoForm.reset({
      clienteId: null,
      dataEmis: dataAtual,
      valorPedido: 0,
    });

    this.fichaVisivel.set(true);
  }

  // Seleciona um pedido para edição.
  selecionarPedido(pedido: Pedido | undefined): void {
    this.definirPedidoSelecionado(pedido, true);
  }

  selecionarPedidoNaGrid(pedido: Pedido | undefined): void {
    this.definirPedidoSelecionado(pedido, this.fichaVisivel());
  }

  private definirPedidoSelecionado(
    pedido: Pedido | undefined,
    abrirFicha: boolean,
  ): void {
    if (!pedido) {
      return;
    }

    if (this.pedidoSelecionado()?.id !== pedido.id) {
      this.itensGridAtualizadosPedidoId.set(null);
    }

    this.pedidoSelecionado.set(pedido);

    this.catalogoPedidos.selecionarPedido(pedido.id);

    this.pedidoForm.setValue({
      clienteId: pedido.clienteId,
      dataEmis: formatarDataHoraLocal(pedido.dataEmis),
      valorPedido: pedido.valorPedido,
    });

    this.clienteVinculado.set(
      this.clientes().find(
        (cliente) => cliente.id === pedido.clienteId,
      ) ?? null,
    );

    if (abrirFicha) {
      this.fichaVisivel.set(true);
    }
  }

  confirmarGridItensAtualizada(pedidoId: number | null): void {
    if (pedidoId !== null && pedidoId === this.pedidoSelecionado()?.id) {
      this.itensGridAtualizadosPedidoId.set(pedidoId);
    }
  }

  // Vincula o cliente e salva o pedido.
  async vincularCliente(): Promise<void> {
    const salvo = await this.recursosPedido.salvarPedido(
      this.pedidoSelecionado(),
      this.pedidoEditavel(),
    );

    if (salvo) {
      this.pedidoSelecionado.set(salvo);
      this.catalogoPedidos.selecionarPedido(salvo.id);
      this.fichaVisivel.set(false);
    }
  }

  atualizarPedidoSelecionado(pedido: Pedido): void {
    if (this.pedidoSelecionado()?.id !== pedido.id) {
      return;
    }

    this.pedidoSelecionado.set(pedido);
    this.pedidoForm.controls.valorPedido.setValue(pedido.valorPedido);
  }

  // Confirma a exclusão do pedido.
  async confirmarExclusaoPedido(pedido: Pedido): Promise<void> {
    if (globalThis.confirm('Deseja excluir o item?')) {
      await this.excluirPedido(pedido);
    }
  }

  // Exclui um pedido.  
  async excluirPedido(
    pedido: Pedido | null = this.pedidoSelecionado(),
  ): Promise<void> {
    if (!pedido) {
      return;
    }

    this.erroPersistencia.set('');

    try {
      await this.catalogoPedidos.excluirPedido(pedido);

      if (this.pedidoSelecionado()?.id === pedido.id) {
        this.fecharFicha();
        this.pedidoSelecionado.set(null);
      }
    } catch (error: unknown) {
      this.erroPersistencia.set(firebaseErrorMessage(error));
    }
  }

  // Fecha a ficha do pedido.
  fecharFicha(): void {
    this.fichaVisivel.set(false);
    this.clienteVinculado.set(null);

    this.pedidoForm.reset({
      clienteId: null,
      dataEmis: '',
      valorPedido: 0,
    });
  }

  // Formato fixo para campos de pedido e grade: dd/MM/yyyy HH:mm.
  formatarDataEmissao(data: Date): string {
    return formatarDataHoraLocal(data);
  }
}
