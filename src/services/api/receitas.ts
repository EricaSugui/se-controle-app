import { api } from './client';
import type { Receita, ReceitaInput } from '../../types';

export function getReceitas(competencia?: string, receitaFixaId?: number): Promise<Receita[]> {
  const params: string[] = [];
  if (competencia) params.push(`competencia=${competencia}`);
  if (receitaFixaId != null) params.push(`receita_fixa_id=${receitaFixaId}`);
  const query = params.length > 0 ? `?${params.join('&')}` : '';
  return api.get<Receita[]>(`/receitas${query}`);
}

// Visão de caixa: receitas com data entre `de` e `ate` (AAAA-MM-DD).
export function getReceitasPorData(de: string, ate: string): Promise<Receita[]> {
  return api.get<Receita[]>(`/receitas?de=${de}&ate=${ate}`);
}

export function getReceita(id: number): Promise<Receita> {
  return api.get<Receita>(`/receitas/${id}`);
}

/** `chaveDeEnvio`: UUID do lançamento; o reenvio devolve o mesmo resultado, sem duplicar. */
export function createReceita(input: ReceitaInput, chaveDeEnvio?: string): Promise<Receita> {
  if (chaveDeEnvio) return api.postWithHeaders<Receita>('/receitas', input, { 'Idempotency-Key': chaveDeEnvio });
  return api.post<Receita>('/receitas', input);
}

export function updateReceita(id: number, input: ReceitaInput): Promise<Receita> {
  return api.put<Receita>(`/receitas/${id}`, input);
}

export function deleteReceita(id: number): Promise<void> {
  return api.delete<void>(`/receitas/${id}`);
}
