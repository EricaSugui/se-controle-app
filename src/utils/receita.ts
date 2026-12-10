// Receita: o líquido (o que entrou na conta) vem primeiro; o bruto sai dele e dos descontos.

/** Bruto = líquido + descontos, em centavos; sem descontos (ou sem líquido), não há bruto a guardar. */
export function brutoDaReceita(liquido: number | null, descontos: number | null): number | null {
  if (liquido == null || descontos == null || descontos <= 0) return null;
  return (Math.round(liquido * 100) + Math.round(descontos * 100)) / 100;
}
