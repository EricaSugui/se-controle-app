// "Quem paga" de uma despesa no acerto: o padrão da casa, uma pessoa ou uma
// divisão por percentual (contrato 3.22.0).

import type { Pagador } from '@/src/types';

export type QuemPaga = {
  modo: 'casa' | 'uma' | 'dividir';
  pessoaId: number | null;
  /** Texto digitado por pessoa, no modo dividir. */
  percentuais: Record<number, string>;
};

export const PADRAO_DA_CASA: QuemPaga = { modo: 'casa', pessoaId: null, percentuais: {} };

export const lerPercentual = (texto: string) => Number(texto.trim().replace(',', '.')) || 0;

export function quemPagaDaCompra(pagadores: Pagador[] | null | undefined): QuemPaga {
  if (!pagadores || pagadores.length === 0) return PADRAO_DA_CASA;
  if (pagadores.length === 1) return { modo: 'uma', pessoaId: pagadores[0].pessoa_id, percentuais: {} };
  return {
    modo: 'dividir',
    pessoaId: null,
    percentuais: Object.fromEntries(pagadores.map((p) => [p.pessoa_id, p.percentual == null ? '' : String(p.percentual).replace('.', ',')])),
  };
}

export const somaDosPercentuais = (quem: QuemPaga, membros: number[]) =>
  Math.round(membros.reduce((s, id) => s + lerPercentual(quem.percentuais[id] ?? ''), 0) * 100) / 100;

/** O que vai para a API; undefined = escolha incompleta (não dá para salvar). */
export function pagadoresParaApi(quem: QuemPaga, membros: number[]): Pagador[] | null | undefined {
  if (quem.modo === 'casa') return null;
  if (quem.modo === 'uma') {
    return quem.pessoaId != null && membros.includes(quem.pessoaId) ? [{ pessoa_id: quem.pessoaId, percentual: 100 }] : undefined;
  }
  const lista = membros
    .map((id) => ({ pessoa_id: id, percentual: lerPercentual(quem.percentuais[id] ?? '') }))
    .filter((p) => p.percentual > 0);
  return Math.abs(somaDosPercentuais(quem, membros) - 100) < 0.01 && lista.every((p) => p.percentual <= 100) ? lista : undefined;
}
