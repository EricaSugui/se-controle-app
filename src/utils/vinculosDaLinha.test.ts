import { describe, expect, it } from '@jest/globals';
import { formatCurrency } from './formatters';
import { entradasDaCombinacao, textoDaCombinacao, normalizarDecisao, decisaoDaDespesa, ehParceladaSemParcela, situacaoDosVinculos, valorParaCriar } from './vinculosDaLinha';
import { resumoCurtoDaDecisao } from './importacaoExtrato';
import type { DespesaParaVincular } from '../types';

const despesa = (extra: Partial<DespesaParaVincular> = {}): DespesaParaVincular => ({
  id: 7,
  data: '2026-08-10',
  descricao: 'Fone',
  casa_nome: 'Casa',
  categoria_nome: null,
  valor: 100,
  total_parcelas: 1,
  parcelas_livres: [1],
  parcela_sugerida: null,
  dias_de_diferenca: 0,
  valor_igual_a_diferenca: false,
  ...extra,
});

describe('situacaoDosVinculos', () => {
  it('diz quanto falta, quando fecha e quanto passa', () => {
    expect(situacaoDosVinculos(160)).toBe(`Faltam ${formatCurrency(160)}`);
    expect(situacaoDosVinculos(0)).toBe('Fechada');
    expect(situacaoDosVinculos(-12.5)).toBe(`Passa ${formatCurrency(12.5)}`);
  });
});

describe('valorParaCriar', () => {
  it('sugere a diferença que falta; passou ou fechou, nada', () => {
    expect(valorParaCriar(160)).toBe(160);
    expect(valorParaCriar(0)).toBeNull();
    expect(valorParaCriar(-3)).toBeNull();
  });
});

describe('decisaoDaDespesa', () => {
  it('à vista liga sem parcela', () => {
    expect(decisaoDaDespesa(despesa(), null)).toEqual({ compra_id: 7 });
  });
  it('parcelada usa a escolhida; sem escolha, a sugerida pela linha', () => {
    const d = despesa({ total_parcelas: 3, parcelas_livres: [2, 3], parcela_sugerida: 2 });
    expect(decisaoDaDespesa(d, 3)).toEqual({ compra_id: 7, parcela: 3 });
    expect(decisaoDaDespesa(d, null)).toEqual({ compra_id: 7, parcela: 2 });
  });
});

describe('ehParceladaSemParcela', () => {
  it('pede a escolha quando é parcelada e nada sugere a parcela', () => {
    expect(ehParceladaSemParcela(despesa({ total_parcelas: 3, parcelas_livres: [1, 2] }), null)).toBe(true);
    expect(ehParceladaSemParcela(despesa({ total_parcelas: 3, parcelas_livres: [1, 2] }), 2)).toBe(false);
    expect(ehParceladaSemParcela(despesa({ total_parcelas: 3, parcela_sugerida: 1 }), null)).toBe(false);
    expect(ehParceladaSemParcela(despesa(), null)).toBe(false);
  });
});

describe('resumoCurtoDaDecisao com várias despesas', () => {
  const base = { tipo: 'compras' as const, decidido_em: '', total_ligado: 40, diferenca: 60 };
  const v = (compra_id: number) => ({ compra_id, parcela: null, registro: { descricao: 'x', data: '2026-08-01', valor: 20, categoria_nome: null, casa_nome: 'Casa', total_parcelas: 1 } });
  it('conta as despesas e diz a situação', () => {
    expect(resumoCurtoDaDecisao({ ...base, vinculos: [v(1), v(2)] })).toBe(`2 despesas · faltam ${formatCurrency(60)}`);
    expect(resumoCurtoDaDecisao({ ...base, vinculos: [v(1)], diferenca: 0 })).toBe('1 despesa · fechada');
  });
});

describe('normalizarDecisao', () => {
  const registro = { descricao: 'Estorno: Loja', data: '2026-09-10', valor: -40, categoria_nome: 'Casa', casa_nome: 'Casa', total_parcelas: 1, estorno_de_id: 3 };
  const compras = { tipo: 'compras' as const, decidido_em: 'd', vinculos: [{ compra_id: 9, parcela: null, registro }], total_ligado: 40, diferenca: 0 };
  const linha = (valor: number, decisao: unknown) => ({ valor, decisao } as never);

  it('entrada (estorno) continua 1:1: volta ao formato de uma despesa só', () => {
    const m = normalizarDecisao(linha(40, compras)) as { decisao: { tipo: string; compra_id: number; registro: { estorno_de_id: number } } };
    expect(m.decisao.tipo).toBe('compra');
    expect(m.decisao.compra_id).toBe(9);
    expect(m.decisao.registro.estorno_de_id).toBe(3);
  });
  it('saída mantém a lista de despesas', () => {
    expect((normalizarDecisao(linha(-40, compras)) as { decisao: { tipo: string } }).decisao.tipo).toBe('compras');
  });
  it('outras decisões e linhas pendentes passam sem mudar', () => {
    const pendente = linha(-40, null);
    expect(normalizarDecisao(pendente)).toBe(pendente);
  });
});

describe('combinação por soma', () => {
  const d = (id: number, parcela: number | null, valor: number) => ({ id, parcela, descricao: 'x', data: '2026-08-12', valor, casa_nome: 'Casa', categoria_nome: null, total_parcelas: parcela ? 3 : 1 });
  const comb = { total: 360, despesas: [d(1, null, 200), d(2, 2, 160)] };
  it('as entradas ligam cada despesa, com a parcela quando há', () => {
    expect(entradasDaCombinacao(comb)).toEqual([{ compra_id: 1 }, { compra_id: 2, parcela: 2 }]);
  });
  it('o texto diz quantas despesas e quanto somam', () => {
    expect(textoDaCombinacao(comb)).toBe(`2 despesas somam ${formatCurrency(360)}`);
    expect(textoDaCombinacao({ total: 90, despesas: [d(1, null, 30), d(2, null, 30), d(3, null, 30)] })).toBe(`3 despesas somam ${formatCurrency(90)}`);
  });
});
