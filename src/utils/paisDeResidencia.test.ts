import { describe, expect, it } from '@jest/globals';
import { PAISES_DE_RESIDENCIA, precisaPerguntarPais } from './paisDeResidencia';

describe('país de residência', () => {
  it('pergunta só quando o back responde null', () => {
    expect(precisaPerguntarPais({ pais_residencia: null })).toBe(true);
    expect(precisaPerguntarPais({ pais_residencia: 'US' })).toBe(false);
    expect(precisaPerguntarPais({})).toBe(false); // back antigo, sem o campo
    expect(precisaPerguntarPais(null)).toBe(false);
  });

  it('cada país traz a moeda do espaço pessoal', () => {
    expect(PAISES_DE_RESIDENCIA.map((p) => [p.codigo, p.moeda])).toEqual([['BR', 'BRL'], ['US', 'USD'], ['JP', 'JPY']]);
  });
});
