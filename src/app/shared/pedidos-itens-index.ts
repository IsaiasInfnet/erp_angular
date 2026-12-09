import { ItensPedido } from '../models/itensped.model';

export interface PedidosItensIndex {
  porPedido: ReadonlyMap<number, readonly ItensPedido[]>;
  porId: ReadonlyMap<number, ItensPedido>;
}

export function indexarItensPedido(
  itens: readonly ItensPedido[],
): PedidosItensIndex {
  const porPedido = new Map<number, ItensPedido[]>();
  const porId = new Map<number, ItensPedido>();

  for (const item of itens) {
    const itensDoPedido = porPedido.get(item.pedidoId);
    if (itensDoPedido) {
      itensDoPedido.push(item);
    } else {
      porPedido.set(item.pedidoId, [item]);
    }

    porId.set(item.id, item);
  }

  return { porPedido, porId };
}
