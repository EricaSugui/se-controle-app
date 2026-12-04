// Contas do recorte da foto de um comprovante. O retângulo é guardado em
// frações da imagem (0 a 1), para valer em qualquer tamanho de tela.

export type Giro = 0 | 90 | 180 | 270;

/** `giro` é aplicado antes: as frações valem na imagem já girada, como a pessoa a vê. */
export type Recorte = { x: number; y: number; largura: number; altura: number; giro?: Giro };

export const FOTO_INTEIRA: Recorte = { x: 0, y: 0, largura: 1, altura: 1 };

/** Quais bordas a alça arrasta; 'mover' leva o retângulo inteiro. */
export type Alca = 'mover' | { esquerda?: boolean; topo?: boolean; direita?: boolean; base?: boolean };

const MINIMO = 0.08;
const entre = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Retângulo depois de arrastar a alça por (dx, dy), em frações, sem sair da imagem. */
export function arrastar(r: Recorte, alca: Alca, dx: number, dy: number): Recorte {
  if (alca === 'mover') return { ...r, x: entre(r.x + dx, 0, 1 - r.largura), y: entre(r.y + dy, 0, 1 - r.altura) };
  let esquerda = r.x;
  let topo = r.y;
  let direita = r.x + r.largura;
  let base = r.y + r.altura;
  if (alca.esquerda) esquerda = entre(esquerda + dx, 0, direita - MINIMO);
  if (alca.direita) direita = entre(direita + dx, esquerda + MINIMO, 1);
  if (alca.topo) topo = entre(topo + dy, 0, base - MINIMO);
  if (alca.base) base = entre(base + dy, topo + MINIMO, 1);
  return { ...r, x: esquerda, y: topo, largura: direita - esquerda, altura: base - topo };
}

export const ehFotoInteira = (r: Recorte) => r.x < 0.005 && r.y < 0.005 && r.largura > 0.99 && r.altura > 0.99;

/** Nada a mudar na foto: inteira e sem giro. */
export const semAjuste = (r: Recorte) => ehFotoInteira(r) && !r.giro;

/** Gira um quarto de volta no sentido do relógio, levando junto o retângulo marcado. */
export function girar(r: Recorte): Recorte {
  const giro = (((r.giro ?? 0) + 90) % 360) as Giro;
  return { x: 1 - r.y - r.altura, y: r.x, largura: r.altura, altura: r.largura, giro };
}

/** Tamanho da imagem depois do giro. */
export const girada = (largura: number, altura: number, giro: Giro = 0) =>
  giro === 90 || giro === 270 ? { largura: altura, altura: largura } : { largura, altura };

/** O recorte em pontos da imagem original. */
export function emPontos(r: Recorte, largura: number, altura: number) {
  const x = entre(Math.round(r.x * largura), 0, largura - 1);
  const y = entre(Math.round(r.y * altura), 0, altura - 1);
  return { x, y, largura: entre(Math.round(r.largura * largura), 1, largura - x), altura: entre(Math.round(r.altura * altura), 1, altura - y) };
}

/** Maior tamanho com a proporção da imagem que cabe na área. */
export function caber(areaLargura: number, areaAltura: number, largura: number, altura: number) {
  const escala = Math.min(areaLargura / largura, areaAltura / altura);
  return { largura: largura * escala, altura: altura * escala };
}
