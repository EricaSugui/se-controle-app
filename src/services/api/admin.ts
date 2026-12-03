import { api } from './client';

// Painel de administradora. Só admin_sistema; não há aqui dado financeiro nem
// arquivo de ninguém.

export type Membro = {
  id: number;
  email: string;
  adicionado_em: string;
  adicionado_por: string | null;
  removido_em: string | null;
  removido_por: string | null;
};

export type Grupo = {
  id: number;
  nome: string;
  /** Códigos dos recursos ligados. */
  recursos: string[];
  membros: Membro[];
  removidos: Membro[];
};

export type PainelDeGrupos = {
  recursos: { codigo: string; nome: string }[];
  leitura: {
    /** Se este ambiente tem o serviço de leitura configurado. */
    ambiente_le: boolean;
    /** O que vem da configuração do servidor (não se muda pelo painel). */
    configuracao: { todos: boolean; emails: string[] };
    leituras_no_mes: number;
  };
  grupos: Grupo[];
};

export const getPainelDeGrupos = () => api.get<PainelDeGrupos>('/admin/grupos');
export const criarGrupo = (nome: string) => api.post<{ id: number; nome: string }>('/admin/grupos', { nome });
export const excluirGrupo = (id: number) => api.delete<void>(`/admin/grupos/${id}`);
export const adicionarMembro = (grupoId: number, email: string) => api.post<unknown>(`/admin/grupos/${grupoId}/membros`, { email });
export const removerMembro = (grupoId: number, membroId: number) => api.delete<void>(`/admin/grupos/${grupoId}/membros/${membroId}`);
export const definirRecursoDoGrupo = (grupoId: number, recurso: string, ligado: boolean) =>
  api.put<void>(`/admin/grupos/${grupoId}/recursos/${recurso}`, { ligado });
