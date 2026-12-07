import { describe, expect, it } from '@jest/globals';
import { contasDaMoeda, moedaDaConta, rotuloMoedaDaConta } from './moeda';

describe('moeda da conta', () => {
  const brl: { id: number; moeda?: string } = { id: 1, moeda: 'BRL' };
  const antiga: { id: number; moeda?: string } = { id: 2 };
  const usd: { id: number; moeda?: string } = { id: 3, moeda: 'USD' };

  it('conta sem moeda é em reais', () => {
    expect(moedaDaConta(antiga)).toBe('BRL');
    expect(moedaDaConta({ moeda: null })).toBe('BRL');
  });

  it('só as contas da moeda da casa entram nas opções', () => {
    expect(contasDaMoeda([brl, antiga, usd], 'BRL').map((c) => c.id)).toEqual([1, 2]);
    expect(contasDaMoeda([brl, antiga, usd], 'USD').map((c) => c.id)).toEqual([3]);
    expect(contasDaMoeda([brl, antiga, usd]).map((c) => c.id)).toEqual([1, 2]);
  });

  it('o rótulo só aparece fora de reais', () => {
    expect(rotuloMoedaDaConta(brl)).toBe('');
    expect(rotuloMoedaDaConta(usd)).toBe('Dólar (US$)');
  });
});
