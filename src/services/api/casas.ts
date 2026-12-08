import { api } from './client';
import type { Casa, EixoAcerto, MembroCasa, MoedaEstrangeira, PaisFiscal } from '../../types';

export function createCasa(nome: string, opcoes: { moeda?: MoedaEstrangeira; pais?: PaisFiscal } = {}): Promise<Casa> {
  return api.post<Casa>('/casas', { nome, ...opcoes });
}

export function getCasas(): Promise<Casa[]> {
  return api.get<Casa[]>('/casas?ativo=true');
}

// nome é obrigatório no PUT; acerto_eixo omitido preserva o valor atual.
export function updateCasa(
  id: number,
  input: { nome: string; acerto_eixo?: EixoAcerto; usa_custeio?: boolean }
): Promise<Casa> {
  return api.put<Casa>(`/casas/${id}`, input);
}

export function vincularPessoa(casaId: number, pessoaId: number): Promise<void> {
  return api.post<void>(`/casas/${casaId}/pessoas`, { pessoa_id: pessoaId, papel: 'admin' });
}

export function desativarCasa(id: number): Promise<Casa> {
  return api.patch<Casa>(`/casas/${id}/desativar`);
}

export function getMembros(casaId: number): Promise<MembroCasa[]> {
  return api.get<MembroCasa[]>(`/casas/${casaId}/pessoas`);
}

export function adicionarPessoaSemLogin(casaId: number, nome: string): Promise<void> {
  return api.post<void>(`/casas/${casaId}/pessoas/sem-login`, { nome });
}

export function removerMembro(casaId: number, pessoaId: number): Promise<void> {
  return api.delete<void>(`/casas/${casaId}/pessoas/${pessoaId}`);
}

export function convidarMembro(casaId: number, email: string, papel: 'membro' | 'admin'): Promise<{ interno?: boolean }> {
  const expires_at = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  return api.post<{ interno?: boolean }>('/convites', { email, casa_id: casaId, papel, expires_at });
}

/** Moeda da casa (só admin; só antes do primeiro lançamento). */
export function definirMoedaDaCasa(casaId: number, moeda: MoedaEstrangeira): Promise<{ id: number; moeda: MoedaEstrangeira }> {
  return api.patch<{ id: number; moeda: MoedaEstrangeira }>(`/casas/${casaId}/moeda`, { moeda });
}

/** O espaço pessoal da pessoa na moeda ("Espaço dólar" etc.): cria, ou devolve o que já existe. */
export function criarEspacoPessoal(moeda: string): Promise<{ id: number; nome: string; criado: boolean }> {
  return api.post<{ id: number; nome: string; criado: boolean }>('/espacos-pessoais', { moeda });
}
