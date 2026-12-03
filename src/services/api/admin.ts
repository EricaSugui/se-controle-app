import { api } from './client';

// Painel de administradora. Só admin_sistema; não há aqui dado financeiro nem
// arquivo de ninguém.

export type Liberacao = {
  id: number;
  email: string;
  liberado_em: string;
  liberado_por: string | null;
  revogado_em: string | null;
  revogado_por: string | null;
};

export type PainelDaLeitura = {
  /** Se este ambiente tem o serviço de leitura configurado. */
  ambiente_le: boolean;
  /** O que vem da configuração do servidor (não se revoga pelo painel). */
  configuracao: { todos: boolean; emails: string[] };
  liberacoes: Liberacao[];
  leituras_no_mes: number;
};

export function getPainelDaLeitura(): Promise<PainelDaLeitura> {
  return api.get<PainelDaLeitura>('/admin/leitura-da-nota');
}

export function liberarLeitura(email: string): Promise<unknown> {
  return api.post('/admin/leitura-da-nota/liberacoes', { email });
}

export function revogarLeitura(id: number): Promise<void> {
  return api.delete<void>(`/admin/leitura-da-nota/liberacoes/${id}`);
}
