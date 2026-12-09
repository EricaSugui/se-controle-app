import { api } from './client';
import type {
  DespesaFixa,
  DespesaFixaExcecao,
  DespesaFixaExcecaoInput,
  DespesaFixaInput,
  DespesaFixaStatusItem,
} from '../../types';

export function getDespesasFixas(filtros?: {
  casaId?: number;
  pessoaId?: number;
  vigente?: boolean;
}): Promise<DespesaFixa[]> {
  const params: string[] = [];
  if (filtros?.casaId != null) params.push(`casa_id=${filtros.casaId}`);
  if (filtros?.pessoaId != null) params.push(`pessoa_id=${filtros.pessoaId}`);
  if (filtros?.vigente != null) params.push(`vigente=${filtros.vigente}`);
  const query = params.length > 0 ? `?${params.join('&')}` : '';
  return api.get<DespesaFixa[]>(`/despesas-fixas${query}`);
}

export function getDespesaFixa(id: number): Promise<DespesaFixa> {
  return api.get<DespesaFixa>(`/despesas-fixas/${id}`);
}

export function createDespesaFixa(input: DespesaFixaInput, chaveDeEnvio?: string): Promise<DespesaFixa> {
  if (chaveDeEnvio) return api.postWithHeaders<DespesaFixa>('/despesas-fixas', input, { 'Idempotency-Key': chaveDeEnvio });
  return api.post<DespesaFixa>('/despesas-fixas', input);
}

export function updateDespesaFixa(id: number, input: DespesaFixaInput): Promise<DespesaFixa> {
  return api.put<DespesaFixa>(`/despesas-fixas/${id}`, input);
}

// Reajuste atômico: encerra o contrato vigente em vigente_desde − 1 dia e
// cria o sucessor (que herda categoria, descrição, tipo, periodicidade e
// cartão/conta padrão) na mesma transação. dia_esperado omitido herda o atual.
export function reajustarDespesaFixa(
  id: number,
  // valor_original_referencia: só para contrato em outra moeda (P2b); omitido copia o atual
  input: { valor_referencia: number; vigente_desde: string; dia_esperado?: number; valor_original_referencia?: number }
): Promise<{ anterior: DespesaFixa; nova: DespesaFixa }> {
  return api.post<{ anterior: DespesaFixa; nova: DespesaFixa }>(
    `/despesas-fixas/${id}/reajustar`,
    input
  );
}

export function encerrarDespesaFixa(id: number, vigenteAte?: string): Promise<DespesaFixa> {
  return api.patch<DespesaFixa>(
    `/despesas-fixas/${id}/encerrar`,
    vigenteAte ? { vigente_ate: vigenteAte } : undefined
  );
}

export function getExcecoesDespesaFixa(despesaFixaId: number): Promise<DespesaFixaExcecao[]> {
  return api.get<DespesaFixaExcecao[]>(`/despesas-fixas/${despesaFixaId}/excecoes`);
}

export function createExcecaoDespesaFixa(
  despesaFixaId: number,
  input: DespesaFixaExcecaoInput
): Promise<DespesaFixaExcecao> {
  return api.post<DespesaFixaExcecao>(`/despesas-fixas/${despesaFixaId}/excecoes`, input);
}

export function deleteExcecaoDespesaFixa(despesaFixaId: number, excecaoId: number): Promise<void> {
  return api.delete<void>(`/despesas-fixas/${despesaFixaId}/excecoes/${excecaoId}`);
}

export function getStatusDespesasFixas(
  competencia?: string,
  folgaDias?: number
): Promise<DespesaFixaStatusItem[]> {
  const params: string[] = [];
  if (competencia) params.push(`competencia=${competencia}`);
  if (folgaDias != null) params.push(`folga_dias=${folgaDias}`);
  const query = params.length > 0 ? `?${params.join('&')}` : '';
  return api.get<DespesaFixaStatusItem[]>(`/despesas-fixas/status${query}`);
}
