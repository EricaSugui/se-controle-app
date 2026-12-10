import { describe, expect, it, jest } from '@jest/globals';
import { diferencaDeValor, podeCorrigirValor, textoDaCorrecao } from './corrigirValorDaDespesa';

jest.mock('../services/api/compras', () => ({ getCompra: jest.fn(), substituirCompra: jest.fn(), updateCompra: jest.fn() }));

const brl = (v: number) => `R$ ${v.toFixed(2)}`;

describe('corrigir o valor da despesa na revisão', () => {
  it('só à vista e em reais', () => {
    expect(podeCorrigirValor({ total_parcelas: 1 })).toBe(true);
    expect(podeCorrigirValor({ total_parcelas: 3 })).toBe(false);
    expect(podeCorrigirValor({ total_parcelas: 1, moeda_original: 'USD' })).toBe(false);
  });

  it('diferença entre o banco e o lançado, em centavos exatos', () => {
    expect(diferencaDeValor(-100.1, 100)).toBe(0.1);
    expect(diferencaDeValor(-90, 100)).toBe(-10);
  });

  it('o texto diz o que acontece conforme a despesa já foi acertada', () => {
    expect(textoDaCorrecao({ acertada: false }, -90, 100, brl)).toContain('passa a ser o do banco');
    expect(textoDaCorrecao({ acertada: true }, -90, 100, brl)).toContain('cancelada');
  });
});
