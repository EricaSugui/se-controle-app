import { describe, expect, it } from '@jest/globals';
import { atualizacaoObrigatoria, lerVersaoDoParametro, temVersaoNova } from './versaoApp';

const publicada = { versao: '1.2.0', versao_codigo: 3, url: 'https://exemplo.test/app' };

describe('lerVersaoDoParametro', () => {
  it('lê o JSON completo', () => {
    expect(lerVersaoDoParametro(JSON.stringify(publicada))).toEqual(publicada);
  });

  it.each([
    '',
    'não é json',
    'null',
    JSON.stringify({ ...publicada, versao_codigo: '3' }),
    JSON.stringify({ ...publicada, versao_codigo: 0 }),
    JSON.stringify({ ...publicada, versao: ' ' }),
    JSON.stringify({ ...publicada, url: 'http://exemplo.test/app' }),
  ])('sem aviso com valor vazio ou inválido: %s', (texto) => {
    expect(lerVersaoDoParametro(texto)).toBeNull();
  });
});

describe('temVersaoNova', () => {
  it('avisa só quando a publicada é maior que a instalada', () => {
    expect(temVersaoNova(2, publicada)).toBe(true);
    expect(temVersaoNova(3, publicada)).toBe(false);
    expect(temVersaoNova(4, publicada)).toBe(false);
  });

  it('sem versão instalada ou publicada, não avisa', () => {
    expect(temVersaoNova(undefined, publicada)).toBe(false);
    expect(temVersaoNova(2, null)).toBe(false);
  });
});

describe('versão mínima', () => {
  const comMinima = (minima: unknown) => lerVersaoDoParametro(JSON.stringify({ ...publicada, versao_codigo_minima: minima }));

  it('lê a mínima válida e ignora a inválida ou acima da publicada', () => {
    expect(comMinima(2)?.versao_codigo_minima).toBe(2);
    expect(comMinima(3)?.versao_codigo_minima).toBe(3);
    for (const invalida of [0, '2', 2.5, 4, null]) expect(comMinima(invalida)).toEqual(publicada);
  });

  it('trava só abaixo da mínima', () => {
    const p = comMinima(3);
    expect(atualizacaoObrigatoria(2, p)).toBe(true);
    expect(atualizacaoObrigatoria(3, p)).toBe(false);
    expect(atualizacaoObrigatoria(2, publicada)).toBe(false);
    expect(atualizacaoObrigatoria(undefined, p)).toBe(false);
    expect(atualizacaoObrigatoria(2, null)).toBe(false);
  });
});
