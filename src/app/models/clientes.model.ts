export class Cliente {
  constructor(
    public id: number,
    public nome: string,
    public email: string,
    public telefone: string,
    public cpf: string,
    public kind: string,
    public dataInsert: Date,
    public imagemUrl: string = '/images/profess_isaias.png',
  ) {}
}