import { describe, expect, it } from '@jest/globals';
import { temVersaoNova } from './versaoApp';

const publicada = { versao: '1.2.0', versao_codigo: 3, url: 'https://exemplo.test/app' };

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
