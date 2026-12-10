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

/** Pacote fiscal para o contador: ZIP com os comprovantes dos dedutíveis, resumo, prestadores e índice (C4c). */
export function baixarPacoteFiscal(casaId: number, de: string, ate: string, beneficiarioId?: number): Promise<{ data: ArrayBuffer; filename: string | null }> {
  const extra = beneficiarioId !== undefined ? `&beneficiario_id=${beneficiarioId}` : '';
  return api.getBinary(`/fiscal/pacote?casa_id=${casaId}&de=${de}&ate=${ate}${extra}`);
}

/** A decisão de dedutível para todas as partes de uma compra paga por mais de um meio. */
export function decidirConjuntoFiscal(
  grupoId: string,
  decisao: { fiscal_status: StatusFiscal | null; natureza_fiscal_id?: number | null; beneficiario_id?: number | null }
): Promise<DecisaoFiscal> {
  return api.put<{ partes: DecisaoFiscal[] }>(`/compras/grupos/${grupoId}/fiscal`, decisao).then((r) => r.partes[0]);
}
