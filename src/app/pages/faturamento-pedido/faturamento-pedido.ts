import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ClientesCatalogoService } from '../../services/clientes-catalogo.service';
import { PedidosCatalogoService } from '../../services/pedidos-catalogo.service';
import { PedidosWorkflowService } from '../../services/pedidos-workflow.service';
import { formatarMoedaBRL } from '../../shared/formatadores';

@Component({
  selector: 'app-faturamento-pedido',
  imports: [RouterLink],
  templateUrl: './faturamento-pedido.html',
  styleUrl: './faturamento-pedido.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FaturamentoPedido {
  private readonly route = inject(ActivatedRoute);
  private readonly catalogoClientes = inject(ClientesCatalogoService);
  readonly catalogoPedidos = inject(PedidosCatalogoService);
  readonly workflowPedidos = inject(PedidosWorkflowService);
  readonly pedidoId = Number(this.route.snapshot.paramMap.get('pedidoId'));
  readonly pedidoIdValido = Number.isSafeInteger(this.pedidoId) && this.pedidoId > 0;
  readonly pedido = computed(
    () => this.catalogoPedidos.pedidos().find((pedido) => pedido.id === this.pedidoId) ?? null,
  );
  readonly cliente = computed(() => {
    const clienteId = this.pedido()?.clienteId;
    return this.catalogoClientes.clientes().find((cliente) => cliente.id === clienteId) ?? null;
  });
  readonly itens = computed(() =>
    this.catalogoPedidos.itensPorPedido().get(this.pedidoId) ?? [],
  );
  readonly etapa = computed(
    () => this.workflowPedidos.pedidos().get(this.pedidoId)?.etapa ?? 'criado',
  );
  readonly etapaRotulo = computed(() => {
    switch (this.etapa()) {
      case 'criado':
        return 'Pedido criado';
      case 'em_analise':
        return 'Em análise';
      case 'aprovado':
        return 'Aprovado';
      case 'em_separacao':
        return 'Em separação';
      case 'faturado':
        return 'Faturado';
      case 'concluido':
        return 'Concluído';
    }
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

  formatarMoeda(valor: number): string {
    return formatarMoedaBRL(valor);
  }
}
