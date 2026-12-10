import { api } from './client';
import type { AntecipacaoInput, AntecipacaoPrevia, Divida, DividaInput, JurosDoAno, PreviaDeDivida } from '../../types';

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

/** O que a quitação antecipada faria, sem gravar. Sem parcelas e valor_parcela, é total. */
export function getPreviaDeAntecipacao(dividaId: number, input: AntecipacaoInput): Promise<AntecipacaoPrevia> {
  return api.post<AntecipacaoPrevia>(`/dividas/${dividaId}/antecipacoes/previa`, input);
}

export function createAntecipacao(dividaId: number, input: AntecipacaoInput, chaveDeEnvio?: string): Promise<Divida> {
  const caminho = `/dividas/${dividaId}/antecipacoes`;
  if (chaveDeEnvio) return api.postWithHeaders<Divida>(caminho, input, { 'Idempotency-Key': chaveDeEnvio });
  return api.post<Divida>(caminho, input);
}

export function deleteAntecipacao(dividaId: number, antecipacaoId: number): Promise<Divida> {
  return api.delete<Divida>(`/dividas/${dividaId}/antecipacoes/${antecipacaoId}`);
}

/** Muda a casa dos juros (null volta ao espaço pessoal); leva as despesas de juros já lançadas. */
export function mudarCasaDosJuros(dividaId: number, casaId: number | null): Promise<Divida> {
  return api.patch<Divida>(`/dividas/${dividaId}`, { casa_id: casaId });
}
