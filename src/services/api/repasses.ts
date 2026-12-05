import { api } from './client';
import type { ListaDeRepasses } from '../../types';

// Repasses esperando confirmação. O registro parte da linha do extrato.
export function getRepasses(): Promise<ListaDeRepasses> {
  return api.get<ListaDeRepasses>('/repasses');
}

export function confirmarRepasse(id: number, contaId: number): Promise<void> {
  return api.post<void>(`/repasses/${id}/confirmacao`, { conta_id: contaId });
}

export function contestarRepasse(id: number, motivo: string | null): Promise<void> {
  return api.post<void>(`/repasses/${id}/contestacao`, { motivo });
}

export function desfazerRepasse(id: number): Promise<void> {
  return api.delete<void>(`/repasses/${id}`);
}
