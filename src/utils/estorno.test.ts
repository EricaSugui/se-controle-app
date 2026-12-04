import { describe, expect, it } from '@jest/globals';
import {
  disponivelParaEstorno,
  erroNoValorDoEstorno,
  escolhasDoEstorno,
  marcaDeEstorno,
  motivosDaCompraParaEstorno,
  podeRegistrarEstorno,
} from './estorno';

const compra = { estorno_de_id: null, estornado: 0, moeda_original: null, valor_parcela: 33.34, total_parcelas: 3, pode_editar: true };

describe('estorno', () => {
  it('o que ainda pode voltar, em centavos exatos', () => {
    expect(disponivelParaEstorno(100.02, 0.01)).toBe(100.01);
    expect(disponivelParaEstorno(100, 100)).toBe(0);
    expect(disponivelParaEstorno(100, 120)).toBe(0);
    expect(disponivelParaEstorno(100, undefined)).toBe(100);
    // NUMERIC do Postgres pode chegar como texto
    expect(disponivelParaEstorno('100.00' as unknown as number, '40.00' as unknown as number)).toBe(60);
  });

  it('só despesa em moeda da casa, editável, que não é estorno e ainda tem saldo', () => {
    expect(podeRegistrarEstorno(compra)).toBe(true);
    expect(podeRegistrarEstorno({ ...compra, estorno_de_id: 7 })).toBe(false);
    expect(podeRegistrarEstorno({ ...compra, moeda_original: 'USD' })).toBe(false);
    expect(podeRegistrarEstorno({ ...compra, pode_editar: false })).toBe(false);
    expect(podeRegistrarEstorno({ ...compra, estornado: 100.02 })).toBe(false);
  });

  it('marca a linha', () => {
    expect(marcaDeEstorno({ estornoDeId: 3, estornado: 0, total: -40 })).toBe('estorno');
    expect(marcaDeEstorno({ estornoDeId: null, estornado: 0, total: 100 })).toBeUndefined();
    expect(marcaDeEstorno({ estornoDeId: null, estornado: 40, total: 100 })).toBe('estornada em parte');
    expect(marcaDeEstorno({ estornoDeId: null, estornado: 100, total: 100 })).toBe('estornada');
  });

  it('diz por que a compra foi sugerida', () => {
    expect(motivosDaCompraParaEstorno({ nome_parecido: true, mesmo_valor: true, mesmo_meio: false })).toBe('Nome parecido, mesmo valor');
    expect(motivosDaCompraParaEstorno({ nome_parecido: false, mesmo_valor: false, mesmo_meio: false })).toBeNull();
  });

  it('confere o valor digitado', () => {
    const f = (v: number) => v.toFixed(2);
    expect(erroNoValorDoEstorno(null, 10, f)).toBe('Informe quanto voltou.');
    expect(erroNoValorDoEstorno(0, 10, f)).toBe('Informe quanto voltou.');
    expect(erroNoValorDoEstorno(10.01, 10, f)).toBe('O estorno não pode passar de 10.00.');
    expect(erroNoValorDoEstorno(10, 10, f)).toBeNull();
  });

  it('pergunta se é o estorno já registrado antes de criar outro', () => {
    const data = (d: string) => d;
    expect(escolhasDoEstorno({ id: 1, estornos_iguais: [], cabe_outro: true }, data).map((e) => e.decisao)).toEqual([{ estorno_de: 1 }]);
    const igual = { id: 9, data: '2026-09-10', cartao_conta_nome: 'BTG' };
    const duas = escolhasDoEstorno({ id: 1, estornos_iguais: [igual], cabe_outro: true }, data);
    expect(duas.map((e) => e.decisao)).toEqual([{ compra_id: 9 }, { estorno_de: 1 }]);
    expect(duas[0].rotulo).toBe('É este, registrado em 2026-09-10');
    // estornada por inteiro: só dá para ligar
    expect(escolhasDoEstorno({ id: 1, estornos_iguais: [igual], cabe_outro: false }, data).map((e) => e.decisao)).toEqual([{ compra_id: 9 }]);
  });
});
