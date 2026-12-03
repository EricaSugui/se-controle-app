import { describe, expect, it } from '@jest/globals';
import { escalaDaFoto } from './reducaoFoto';

const saida = (l: number, a: number) => {
  const e = escalaDaFoto(l, a);
  return [Math.round(l * e), Math.round(a * e)];
};

describe('escalaDaFoto', () => {
  it('foto comum: lado maior de 2000 px, em pé ou deitada', () => {
    expect(saida(3024, 4032)).toEqual([1500, 2000]);
    expect(saida(4032, 3024)).toEqual([2000, 1500]);
    expect(saida(2481, 3532)).toEqual([1405, 2000]);
  });

  it('nota comprida recortada preserva a largura', () => {
    expect(saida(1117, 3624)).toEqual([1100, 3569]);
    expect(saida(3624, 1117)).toEqual([3569, 1100]);
  });

  it('nota muito comprida respeita os tetos', () => {
    const [l, a] = saida(1500, 12000);
    expect(a).toBeLessThanOrEqual(5000);
    expect(l * a).toBeLessThanOrEqual(4_510_000);
  });

  it('nunca amplia', () => {
    expect(escalaDaFoto(616, 2000)).toBe(1);
    expect(escalaDaFoto(500, 4000)).toBe(1);
    expect(escalaDaFoto(800, 600)).toBe(1);
  });
});
