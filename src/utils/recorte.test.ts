import { describe, expect, it } from '@jest/globals';
import { FOTO_INTEIRA, arrastar, caber, ehFotoInteira, emPontos, girada, girar, semAjuste } from './recorte';

const arredondado = (r: object) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round((v as number) * 1000) / 1000]));

describe('arrastar', () => {
  it('puxa as bordas para dentro', () => {
    const r = arrastar(arrastar(FOTO_INTEIRA, { esquerda: true, topo: true }, 0.2, 0.1), { direita: true }, -0.3, 0);
    expect(arredondado(r)).toEqual({ x: 0.2, y: 0.1, largura: 0.5, altura: 0.9 });
  });

  it('não sai da imagem nem deixa o retângulo sumir', () => {
    expect(arrastar(FOTO_INTEIRA, { esquerda: true }, -1, 0)).toEqual(FOTO_INTEIRA);
    expect(arrastar(FOTO_INTEIRA, { direita: true, base: true }, -2, -2).largura).toBeCloseTo(0.08);
    expect(arrastar(FOTO_INTEIRA, { topo: true }, 0, 5).altura).toBeCloseTo(0.08);
  });

  it('mover mantém o tamanho e para na borda', () => {
    const r = { x: 0.1, y: 0.1, largura: 0.5, altura: 0.5 };
    expect(arrastar(r, 'mover', 1, -1)).toEqual({ x: 0.5, y: 0, largura: 0.5, altura: 0.5 });
  });
});

describe('girar', () => {
  it('leva o retângulo junto: o canto de cima à esquerda vai para cima à direita', () => {
    expect(arredondado(girar({ x: 0, y: 0, largura: 0.2, altura: 0.5 }))).toEqual({ x: 0.5, y: 0, largura: 0.5, altura: 0.2, giro: 90 });
  });

  it('quatro giros voltam ao começo', () => {
    const r = { x: 0.1, y: 0.2, largura: 0.3, altura: 0.4 };
    expect(arredondado(girar(girar(girar(girar(r)))))).toEqual({ ...r, giro: 0 });
  });

  it('foto inteira girada continua inteira, mas tem ajuste a aplicar', () => {
    const r = girar(FOTO_INTEIRA);
    expect(ehFotoInteira(r)).toBe(true);
    expect(semAjuste(r)).toBe(false);
    expect(girada(3000, 4000, r.giro)).toEqual({ largura: 4000, altura: 3000 });
  });

  it('arrastar não perde o giro', () => {
    expect(arrastar(girar(FOTO_INTEIRA), { topo: true }, 0, 0.2).giro).toBe(90);
  });
});

describe('recorte na imagem', () => {
  it('reconhece a foto inteira', () => {
    expect(ehFotoInteira(FOTO_INTEIRA)).toBe(true);
    expect(ehFotoInteira({ x: 0, y: 0, largura: 0.9, altura: 1 })).toBe(false);
  });

  it('converte para pontos sem passar do tamanho', () => {
    expect(emPontos({ x: 0.25, y: 0.5, largura: 0.5, altura: 0.5 }, 3024, 4032)).toEqual({ x: 756, y: 2016, largura: 1512, altura: 2016 });
    const p = emPontos({ x: 0.333, y: 0.333, largura: 0.667, altura: 0.667 }, 101, 101);
    expect(p.x + p.largura).toBeLessThanOrEqual(101);
    expect(p.y + p.altura).toBeLessThanOrEqual(101);
  });

  it('encaixa a imagem na área mantendo a proporção', () => {
    expect(caber(400, 600, 3000, 4000)).toEqual({ largura: 400, altura: expect.closeTo(533.33, 1) });
    expect(caber(400, 600, 1000, 4000)).toEqual({ largura: 150, altura: 600 });
  });
});
