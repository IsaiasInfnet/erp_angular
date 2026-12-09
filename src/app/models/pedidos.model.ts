export class Pedidos {
  constructor(
    public id: number,
    public clienteId: number,
    public valorPedido: number,
    public dataEmis: Date,
    public formapgto: number,
    public tipoPedido: number,
  ) {}
}