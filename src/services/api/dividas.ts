import { api } from './client';
import type { Divida, DividaInput, JurosDoAno, PreviaDeDivida } from '../../types';

export function getDividas(): Promise<Divida[]> {
  return api.get<Divida[]>('/dividas');
}

export function getDivida(id: number): Promise<Divida> {
  return api.get<Divida>(`/dividas/${id}`);
}

export function getJurosDoAno(ano?: number): Promise<JurosDoAno> {
  return api.get<JurosDoAno>(`/dividas/resumo${ano ? `?ano=${ano}` : ''}`);
}

export function getPreviaDeDivida(input: DividaInput): Promise<PreviaDeDivida> {
  return api.post<PreviaDeDivida>('/dividas/previa', input);
}

export function createDivida(input: DividaInput, chaveDeEnvio?: string): Promise<Divida> {
  if (chaveDeEnvio) return api.postWithHeaders<Divida>('/dividas', input, { 'Idempotency-Key': chaveDeEnvio });
  return api.post<Divida>('/dividas', input);
}

/** paga true/false decide; null volta ao automático (paga no vencimento). */
export function marcarParcela(dividaId: number, numero: number, paga: boolean | null): Promise<Divida> {
  return api.patch<Divida>(`/dividas/${dividaId}/parcelas/${numero}`, { paga });
}

export function deleteDivida(id: number): Promise<void> {
  return api.delete<void>(`/dividas/${id}`);
}
