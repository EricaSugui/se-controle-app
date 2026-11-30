import { api } from './client';
import type { DecisaoFiscal, NaturezasDaCasa, PaisFiscal, RevisaoFiscal, SituacaoRevisao, StatusFiscal } from '../../types';

// Despesas dedutíveis (P3, C4). Agnóstico por país: o catálogo de naturezas
// vem da casa; sem catálogo (país ainda não suportado), o app esconde a marcação.

export function getNaturezasFiscais(casaId: number): Promise<NaturezasDaCasa> {
  return api.get<NaturezasDaCasa>(`/fiscal/naturezas?casa_id=${casaId}`);
}

export function getRevisaoFiscal(f: { casaId: number; ano: number; situacao?: SituacaoRevisao; beneficiarioId?: number }): Promise<RevisaoFiscal> {
  const params = new URLSearchParams({ casa_id: String(f.casaId), ano: String(f.ano), situacao: f.situacao ?? 'pendentes' });
  if (f.beneficiarioId !== undefined) params.set('beneficiario_id', String(f.beneficiarioId));
  return api.get<RevisaoFiscal>(`/fiscal/revisao?${params}`);
}

/** A decisão final da despesa. status null volta a "sem revisão". Não mexe em valores nem parcelas. */
export function decidirDespesaFiscal(
  compraId: number,
  decisao: { fiscal_status: StatusFiscal | null; natureza_fiscal_id?: number | null; beneficiario_id?: number | null }
): Promise<DecisaoFiscal> {
  return api.put<DecisaoFiscal>(`/compras/${compraId}/fiscal`, decisao);
}

/** País fiscal da casa (só admin). Trocar desfaz as marcações do país antigo. */
export function definirPaisDaCasa(casaId: number, pais: PaisFiscal): Promise<{ id: number; pais: PaisFiscal }> {
  return api.patch<{ id: number; pais: PaisFiscal }>(`/casas/${casaId}/pais`, { pais });
}
