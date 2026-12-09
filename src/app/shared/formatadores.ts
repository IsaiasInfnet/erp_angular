const formatadorMoedaBRL = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatarMoedaBRL(valor: number | null | undefined): string {
  return formatadorMoedaBRL.format(Number(valor ?? 0));
}
