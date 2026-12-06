// Regras de tela da conciliação 1:N (P6): várias despesas para uma linha de
// saída do extrato. Plano: se-controle-workspace, docs/planos/conciliacao-1n.md.

import { formatCurrency } from './formatters';
import type { CombinacaoPorSoma, DespesaParaVincular, DecisaoMovimentoInput, MovimentoRevisao } from '../types';

const centavos = (v: number) => Math.round(v * 100);

/** "Faltam R$ 160,00", "Fechada" ou "Passa R$ 12,50". */
export function situacaoDosVinculos(diferenca: number): string {
  const c = centavos(diferenca);
  if (c === 0) return 'Fechada';
  return c > 0 ? `Faltam ${formatCurrency(c / 100)}` : `Passa ${formatCurrency(-c / 100)}`;
}

/** Valor com que "Criar despesa" já vem preenchido: o que falta; nada se já fechou ou passou. */
export function valorParaCriar(diferenca: number): number | null {
  return centavos(diferenca) > 0 ? centavos(diferenca) / 100 : null;
}

/** Parcelada sem parcela sugerida pela linha: a pessoa escolhe qual. */
export function ehParceladaSemParcela(d: Pick<DespesaParaVincular, 'total_parcelas' | 'parcela_sugerida'>, escolhida: number | null): boolean {
  return d.total_parcelas > 1 && d.parcela_sugerida == null && escolhida == null;
}

/** O que enviar para ligar a despesa: à vista sem parcela; parcelada, a escolhida ou a sugerida. */
export function decisaoDaDespesa(d: Pick<DespesaParaVincular, 'id' | 'total_parcelas' | 'parcela_sugerida'>, escolhida: number | null): { compra_id: number; parcela?: number } {
  const parcela = d.total_parcelas > 1 ? escolhida ?? d.parcela_sugerida : null;
  return parcela ? { compra_id: d.id, parcela } : { compra_id: d.id };
}

export type EntradaDeVinculo = Extract<DecisaoMovimentoInput, { compra_id: number }>;

/**
 * O back manda `compras` para qualquer linha ligada a despesas. Numa entrada
 * (estorno) o vínculo continua 1:1 e a tela segue como sempre: vira `compra`.
 */
export function normalizarDecisao<M extends Pick<MovimentoRevisao, 'valor' | 'decisao'>>(m: M): M {
  const d = m.decisao;
  if (!d || d.tipo !== 'compras' || Number(m.valor) < 0) return m;
  const primeiro = d.vinculos[0];
  if (!primeiro) return m;
  return { ...m, decisao: { tipo: 'compra', compra_id: primeiro.compra_id, parcela: primeiro.parcela, decidido_em: d.decidido_em, registro: primeiro.registro } };
}

/** O que enviar, uma a uma, para ligar todas as despesas da combinação. */
export const entradasDaCombinacao = (c: CombinacaoPorSoma): { compra_id: number; parcela?: number }[] =>
  c.despesas.map((d) => (d.parcela ? { compra_id: d.id, parcela: d.parcela } : { compra_id: d.id }));

export const textoDaCombinacao = (c: CombinacaoPorSoma) => `${c.despesas.length} despesas somam ${formatCurrency(c.total)}`;
