import { describe, expect, it } from '@jest/globals';
import {
  aplicarSugestao,
  confirmarManual,
  converter,
  formatarEmMoeda,
  moedaParaApi,
  SEM_MOEDA,
  textoFonteCotacao,
  textoValorDuplo,
} from './moeda';

const nbsp = (t: string) => t.replace(/ /g, ' ');

describe('formatação', () => {
  it('formata em reais e em dólar no padrão brasileiro', () => {
    expect(nbsp(formatarEmMoeda(112.4))).toBe('R$ 112,40');
    expect(nbsp(formatarEmMoeda(20, 'USD'))).toBe('US$ 20,00');
  });

  it('valor duplo com a cotação implícita', () => {
    expect(nbsp(textoValorDuplo(112.4, 'USD', 20))).toBe('US$ 20,00 · R$ 112,40 (US$ 1 = R$ 5,62)');
  });

  it('converte arredondando para centavos', () => {
    expect(converter(20, 5.543)).toBe(110.86);
    expect(converter(7.99, 5.62)).toBe(44.9);
  });

  it('iene: sem centavos, símbolo ¥ e cotação por 100', () => {
    expect(nbsp(formatarEmMoeda(1500, 'JPY'))).toBe('¥ 1.500');
    expect(converter(1500, 0.03474)).toBe(52.11);
    expect(nbsp(textoValorDuplo(52.11, 'JPY', 1500))).toBe('¥ 1.500 · R$ 52,11 (¥ 100 = R$ 3,47)');
  });
});

describe('textoFonteCotacao', () => {
  it('diz de onde veio e avisa que a PTAX não tem IOF', () => {
    expect(textoFonteCotacao({ cotacao: 5.62, fonte: 'ultima_confirmada', data_referencia: '2026-11-10' })).toBe(
      'Sugestão pela sua última cotação confirmada de 2026-11-10.'
    );
    expect(textoFonteCotacao({ cotacao: 5.543, fonte: 'ptax', data_referencia: '2026-11-27' })).toMatch(/PTAX.*sem IOF/);
    expect(textoFonteCotacao({ cotacao: null, fonte: null, data_referencia: null })).toMatch(/digite/);
  });
});

describe('estimado × confirmado', () => {
  const base = { ...SEM_MOEDA, moedaOriginal: 'USD' as const, valorOriginal: 20, valorParcela: null as number | null };
  const ptax = { cotacao: 5.543, fonte: 'ptax' as const, data_referencia: '2026-11-27' };

  it('a sugestão preenche o valor em reais e marca como estimada, com a fonte', () => {
    expect(aplicarSugestao(base, ptax)).toMatchObject({ valorParcela: 110.86, conversao: 'estimada', conversaoFonte: 'ptax' });
  });

  it('sem cotação, fica estimada sem valor (a pessoa digita)', () => {
    expect(aplicarSugestao(base, null)).toMatchObject({ valorParcela: null, conversao: 'estimada' });
  });

  it('valor confirmado não é tocado pela sugestão', () => {
    const confirmado = confirmarManual({ ...base, valorParcela: 112.8 });
    expect(confirmado).toMatchObject({ conversao: 'confirmada', conversaoFonte: 'manual' });
    expect(aplicarSugestao(confirmado, ptax).valorParcela).toBe(112.8);
  });

  it('em reais, nada muda', () => {
    const emReais = { ...SEM_MOEDA, valorParcela: 50 };
    expect(aplicarSugestao(emReais, ptax)).toBe(emReais);
    expect(confirmarManual(emReais)).toBe(emReais);
  });
});

describe('moedaParaApi', () => {
  it('manda os quatro campos, ou null para limpar', () => {
    expect(moedaParaApi({ moedaOriginal: 'USD', valorOriginal: 20, conversao: 'estimada', conversaoFonte: 'ptax' })).toEqual({
      moeda_original: 'USD', valor_original: 20, conversao: 'estimada', conversao_fonte: 'ptax',
    });
    expect(moedaParaApi(SEM_MOEDA)).toEqual({ moeda_original: null, valor_original: null, conversao: null, conversao_fonte: null });
    expect(moedaParaApi({ ...SEM_MOEDA, moedaOriginal: 'USD' }).moeda_original).toBeNull();
  });
});
