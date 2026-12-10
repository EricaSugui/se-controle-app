import { describe, expect, it } from '@jest/globals';
import { brutoDaReceita } from './receita';

describe('bruto da receita', () => {
  it('é o líquido mais os descontos, sem erro de centavos', () => {
    expect(brutoDaReceita(4321.1, 678.9)).toBe(5000);
    expect(brutoDaReceita(0.1, 0.2)).toBe(0.3);
  });

  it('sem descontos ou sem líquido, não há bruto', () => {
    expect(brutoDaReceita(1000, null)).toBeNull();
    expect(brutoDaReceita(1000, 0)).toBeNull();
    expect(brutoDaReceita(null, 50)).toBeNull();
  });
});
