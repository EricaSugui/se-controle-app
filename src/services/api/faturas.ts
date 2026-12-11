import { api } from './client';
import type { Fatura, FaturaInput, PagamentoParaLigar } from '../../types';

export function getFaturas(cartaoContaId: number): Promise<Fatura[]> {
  return api.get<Fatura[]>(`/faturas?cartao_conta_id=${cartaoContaId}`);
}

export function getFatura(id: number): Promise<Fatura> {
  return api.get<Fatura>(`/faturas/${id}`);
}

/** Saídas marcadas como pagamento de fatura, ainda sem fatura, perto do vencimento desta. */
export function getPagamentosParaLigar(faturaId: number): Promise<PagamentoParaLigar[]> {
  return api.get<PagamentoParaLigar[]>(`/faturas/${faturaId}/pagamentos-para-ligar`);
}

export function updateFatura(id: number, input: FaturaInput): Promise<Fatura> {
  return api.put<Fatura>(`/faturas/${id}`, input);
}
