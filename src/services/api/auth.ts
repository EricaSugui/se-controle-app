import type { Usuario } from '../../types';
import { api } from './client';

export function getMe(): Promise<Usuario> {
  return api.get<Usuario>('/auth/me');
}

/** Informa o país onde a pessoa mora; o espaço pessoal base segue a moeda dele. */
export function definirPaisDeResidencia(pais: string): Promise<{ pais: string; espaco_atualizado: boolean }> {
  return api.put<{ pais: string; espaco_atualizado: boolean }>('/auth/me/pais-residencia', { pais });
}
