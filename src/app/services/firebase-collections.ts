export const FIREBASE_COLLECTIONS = {
  clientes: 'erp_clientes',
  produtos: 'erp_produtos',
  pedidos: 'erp_pedidos',
  workflowPedidos: 'erp_workflow_pedidos',
  itensPedido: 'erp_itens_pedido',
  usuarios: 'erp_usuarios',
} as const;

export type FirebaseCollectionName =
  (typeof FIREBASE_COLLECTIONS)[keyof typeof FIREBASE_COLLECTIONS];
