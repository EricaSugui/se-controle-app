// Quanto reduzir a foto de um comprovante antes do envio (web e app).
// A regra geral é lado maior de 2000 px. Nota comprida recortada é a exceção:
// com 2000 px de altura ela sairia estreita demais para ler o texto, então a
// largura é preservada, dentro de um teto de altura e de pontos.

const LADO_MAXIMO = 2000;
const LADO_MENOR_DESEJADO = 1100;
const LADO_MAXIMO_COMPRIDA = 5000;
const PONTOS_MAXIMOS_COMPRIDA = 4_500_000;

/** Fator de redução (1 = não reduz; nunca amplia). */
export function escalaDaFoto(largura: number, altura: number): number {
  const maior = Math.max(largura, altura);
  const menor = Math.min(largura, altura);
  const geral = Math.min(1, LADO_MAXIMO / maior);
  const comprida = Math.min(1, LADO_MENOR_DESEJADO / menor, LADO_MAXIMO_COMPRIDA / maior, Math.sqrt(PONTOS_MAXIMOS_COMPRIDA / (largura * altura)));
  return Math.max(geral, comprida);
}
