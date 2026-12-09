export function formatarDataHoraLocal(data: Date): string {
  if (!(data instanceof Date) || Number.isNaN(data.getTime())) {
    return '';
  }

  const doisDigitos = (valor: number): string => String(valor).padStart(2, '0');
  const dia = doisDigitos(data.getDate());
  const mes = doisDigitos(data.getMonth() + 1);
  const ano = data.getFullYear();
  const hora = doisDigitos(data.getHours());
  const minuto = doisDigitos(data.getMinutes());

  return `${dia}/${mes}/${ano} ${hora}:${minuto}`;
}

export function converterDataHoraLocal(valor: string): Date | null {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/.exec(valor);
  if (!partes) {
    return null;
  }

  const [, diaTexto, mesTexto, anoTexto, horaTexto, minutoTexto] = partes;
  const ano = Number(anoTexto);
  const mes = Number(mesTexto);
  const dia = Number(diaTexto);
  const hora = Number(horaTexto);
  const minuto = Number(minutoTexto);
  const data = new Date(ano, mes - 1, dia, hora, minuto);

  if (
    data.getFullYear() !== ano ||
    data.getMonth() !== mes - 1 ||
    data.getDate() !== dia ||
    data.getHours() !== hora ||
    data.getMinutes() !== minuto
  ) {
    return null;
  }

  return data;
}
