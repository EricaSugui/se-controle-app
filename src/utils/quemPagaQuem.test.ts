import { describe, expect, it } from '@jest/globals';
import { quemPagaQuem } from './quemPagaQuem';

const saldos = (valores: Record<string, number>) =>
  Object.entries(valores).map(([nome, saldo], i) => ({
    pessoa_id: i + 1, nome, saldo, devido: 0, desembolsado: 0, pagamentos_enviados: 0, pagamentos_recebidos: 0,
  }));
const frases = (valores: Record<string, number>) => quemPagaQuem(saldos(valores)).map((t) => `${t.de_nome}>${t.para_nome} ${t.valor}`);

describe('quemPagaQuem', () => {
  it('um deve para um', () => {
    expect(frases({ Ana: 50, Bia: -50 })).toEqual(['Bia>Ana 50']);
  });

  it('várias pessoas: quem mais deve paga quem mais tem a receber', () => {
    expect(frases({ Ana: -186.66, Mae: 200, Bia: 394.5, Caio: -407.84 })).toEqual([
      'Caio>Bia 394.5',
      'Caio>Mae 13.34',
      'Ana>Mae 186.66',
    ]);
  });

  it('contas em dia não geram transferência', () => {
    expect(frases({ Ana: 0, Bia: 0.001 })).toEqual([]);
    expect(frases({})).toEqual([]);
  });
});
