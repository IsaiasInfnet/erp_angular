
export class Produto {
  constructor(
    public id: string,
    public nome: string,
    public preco: number,
    public precoCusto: number,
    public estoque: number,
    public unidade: string,
    public fabr: string,
    public imagemUrl: string = '/images/horti_fruit.png',
    public estoqueReservado: number = 0,
  ) {}
}