import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Cliente } from '../../models/clientes.model';
import { ItensPedido } from '../../models/itensped.model';
import { EtapaPedido, PedidoWorkflow } from '../../models/pedido-workflow.model';
import { Pedidos as Pedido } from '../../models/pedidos.model';
import { ClientesCatalogoService } from '../../services/clientes-catalogo.service';
import { PedidosCatalogoService } from '../../services/pedidos-catalogo.service';
import { PedidosWorkflowService } from '../../services/pedidos-workflow.service';
import { formatarMoedaBRL } from '../../shared/formatadores';

interface PedidoWorkflowLinha {
  pedido: Pedido;
  cliente: Cliente | null;
  itens: readonly ItensPedido[];
  workflow: PedidoWorkflow | null;
  etapa: EtapaPedido;
}

@Component({
  selector: 'app-erp-workflow',
  imports: [RouterLink],
  templateUrl: './erp_workflow.html',
  styleUrl: './erp_workflow.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErpWorkflow {
  private readonly catalogoClientes = inject(ClientesCatalogoService);
  readonly catalogoPedidos = inject(PedidosCatalogoService);
  readonly workflowPedidos = inject(PedidosWorkflowService);
  private readonly mensagensPorPedido = signal<ReadonlyMap<number, string>>(new Map());

  readonly etapas: ReadonlyArray<{ id: EtapaPedido; rotulo: string }> = [
    { id: 'criado', rotulo: 'Pedido criado' },
    { id: 'em_analise', rotulo: 'Em análise' },
    { id: 'aprovado', rotulo: 'Aprovado' },
    { id: 'em_separacao', rotulo: 'Em separação' },
    { id: 'faturado', rotulo: 'Faturado' },
    { id: 'concluido', rotulo: 'Concluído' },
  ];
  readonly pedidos = computed<PedidoWorkflowLinha[]>(() => {
    const clientes = this.catalogoClientes.clientes();
    const itensPorPedido = this.catalogoPedidos.itensPorPedido();
    const workflows = this.workflowPedidos.pedidos();
    return this.catalogoPedidos.pedidos().map((pedido) => {
      const workflow = workflows.get(pedido.id) ?? null;
      return {
        pedido,
        cliente: clientes.find((cliente) => cliente.id === pedido.clienteId) ?? null,
        itens: itensPorPedido.get(pedido.id) ?? [],
        workflow,
        etapa: workflow?.etapa ?? 'criado',
      };
    });
  });
  readonly carregando = computed(
    () =>
      this.catalogoPedidos.loading() ||
      this.catalogoPedidos.itensLoading() ||
      this.workflowPedidos.loading(),
  );
  readonly erro = computed(
    () =>
      this.catalogoPedidos.error() ||
      this.catalogoPedidos.itensError() ||
      this.workflowPedidos.error(),
  );
  readonly operacaoEmAndamento = signal<number | null>(null);

  etapaConcluida(atual: EtapaPedido, indice: number): boolean {
    return this.etapas.findIndex((etapa) => etapa.id === atual) > indice;
  }

  mensagemPedido(pedidoId: number): string {
    return this.mensagensPorPedido().get(pedidoId) ?? '';
  }

  async analisarPedido(pedidoId: number): Promise<void> {
    await this.executar(pedidoId, async () => {
      const problemas = await this.workflowPedidos.analisarPedido(pedidoId);
      return problemas.length > 0
        ? `Análise encontrou pendências: ${problemas.join(' ')}`
        : 'Análise concluída. Revise as condições comerciais antes da aprovação responsável.';
    });
  }

  async aprovarPedido(pedidoId: number): Promise<void> {
    await this.executar(pedidoId, async () => {
      const problemas = await this.workflowPedidos.aprovarPedido(pedidoId);
      return problemas.length > 0
        ? `A aprovação foi bloqueada: ${problemas.join(' ')}`
        : 'Pedido aprovado e estoque reservado pelo usuário autenticado.';
    });
  }

  async iniciarSeparacao(pedidoId: number): Promise<void> {
    await this.executar(pedidoId, async () => {
      await this.workflowPedidos.iniciarSeparacao(pedidoId);
      return 'Pedido encaminhado para separação.';
    });
  }

  async concluirPedido(pedidoId: number): Promise<void> {
    await this.executar(pedidoId, async () => {
      await this.workflowPedidos.concluirPedido(pedidoId);
      return 'Pedido concluído e estoque atualizado.';
    });
  }

  formatarMoeda(valor: number): string {
    return formatarMoedaBRL(valor);
  }

  private async executar(pedidoId: number, operacao: () => Promise<string>): Promise<void> {
    this.operacaoEmAndamento.set(pedidoId);
    this.definirMensagem(pedidoId, '');
    try {
      this.definirMensagem(pedidoId, await operacao());
    } catch (error: unknown) {
      this.definirMensagem(
        pedidoId,
        error instanceof Error ? error.message : 'Não foi possível atualizar o workflow.',
      );
    } finally {
      this.operacaoEmAndamento.set(null);
    }
  }

  private definirMensagem(pedidoId: number, mensagem: string): void {
    this.mensagensPorPedido.update((atuais) => {
      const atualizadas = new Map(atuais);
      if (mensagem) {
        atualizadas.set(pedidoId, mensagem);
      } else {
        atualizadas.delete(pedidoId);
      }
      return atualizadas;
    });
  }
}
