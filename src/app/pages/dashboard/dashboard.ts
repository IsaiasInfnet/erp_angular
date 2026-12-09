import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { PedidosCatalogoService } from '../../services/pedidos-catalogo.service';
import { ClientesCatalogoService } from '../../services/clientes-catalogo.service';
import { ProdutosCatalogoService } from '../../services/produtos-catalogo.service';

const formatadorQuantidade = new Intl.NumberFormat('pt-BR');
const formatadorMoeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

@Component({
  selector: 'app-dashboard',
  imports: [],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard {
  private readonly catalogoPedidos = inject(PedidosCatalogoService);
  private readonly catalogoClientes = inject(ClientesCatalogoService);
  private readonly catalogoProdutos = inject(ProdutosCatalogoService);

  readonly indicadores = computed(() => {
    const pedidos = this.catalogoPedidos.pedidos();
    const possuiValorInvalido = pedidos.some(
      (pedido) => !Number.isFinite(pedido.valorPedido),
    );
    const faturamento = pedidos.reduce(
      (total, pedido) =>
        Number.isFinite(pedido.valorPedido) ? total + pedido.valorPedido : total,
      0,
    );

    return [
      this.criarIndicador(
        'Pedidos',
        'bi-cart',
        'warning',
        this.catalogoPedidos.loading(),
        this.catalogoPedidos.error(),
        formatadorQuantidade.format(pedidos.length),
      ),
      this.criarIndicador(
        'Faturamento',
        'bi-currency-dollar',
        'info',
        this.catalogoPedidos.loading(),
        possuiValorInvalido
          ? 'Há pedido com valor inválido; não foi possível calcular o total.'
          : this.catalogoPedidos.error(),
        formatadorMoeda.format(faturamento),
      ),
      this.criarIndicador(
        'Clientes',
        'bi-people',
        'primary',
        this.catalogoClientes.loading(),
        this.catalogoClientes.error(),
        formatadorQuantidade.format(this.catalogoClientes.clientes().length),
      ),
      this.criarIndicador(
        'Produtos',
        'bi-box-seam',
        'success',
        this.catalogoProdutos.loading(),
        this.catalogoProdutos.error(),
        formatadorQuantidade.format(this.catalogoProdutos.produtos().length),
      ),
    ];
  });

  private criarIndicador(
    titulo: string,
    icone: string,
    cor: string,
    carregando: boolean,
    erro: string,
    valor: string,
  ) {
    return {
      titulo,
      icone,
      cor,
      valor: carregando ? 'Carregando...' : erro ? '—' : valor,
      status: carregando ? 'Buscando dados no banco...' : erro || 'Total registrado',
    };
  }

}
