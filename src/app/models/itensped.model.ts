export interface ItemPedidoInput {
  id?: number;
  pedidoId: number;
  produtoId: number;
  Quant: number;
  precoUnit: number;
  subTotal: number;
  desconto?: number;
  codCliente: number;
  produtoNome: string;
}

export class ItensPedido {
  constructor(
    public id: number,
    public pedidoId: number,
    public produtoId: number,
    public Quant: number,
    public precoUnit: number,
    public subTotal: number,
    public desconto: number,
    public codCliente: number = 0,
    public produtoNome: string = '',
  ) {}
}