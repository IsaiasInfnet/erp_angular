export const ETAPAS_PEDIDO = [
  'criado',
  'em_analise',
  'aprovado',
  'em_separacao',
  'faturado',
  'concluido',
] as const;

export type EtapaPedido = (typeof ETAPAS_PEDIDO)[number];

export interface ReservaEstoquePedido {
  produtoId: number;
  quantidade: number;
}

export interface PedidoWorkflow {
  pedidoId: number;
  etapa: EtapaPedido;
  reservas: ReservaEstoquePedido[];
  problemasAnalise: string[];
  atualizadoEm: Date | null;
  atualizadoPor: string;
  aprovadoPor: string;
}
