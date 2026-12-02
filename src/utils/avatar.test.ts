import { describe, expect, it } from '@jest/globals';
import { CORES_DE_AVATAR, corDaPessoa, inicialDaPessoa } from './avatar';

describe('avatar da pessoa', () => {
  it('a inicial é a primeira letra em maiúscula, com acento', () => {
    expect(inicialDaPessoa('marcelo')).toBe('M');
    expect(inicialDaPessoa('  érica silva')).toBe('É');
    expect(inicialDaPessoa('')).toBe('?');
  });

  it('a cor é estável para o mesmo id e varia entre ids vizinhos', () => {
    expect(corDaPessoa(7)).toBe(corDaPessoa(7));
    expect(corDaPessoa(1)).not.toBe(corDaPessoa(2));
    expect(CORES_DE_AVATAR).toContain(corDaPessoa(123456));
  });
});
