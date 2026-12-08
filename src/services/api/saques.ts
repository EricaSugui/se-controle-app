import { api } from './client';
import type { SaqueOuDeposito, SaqueOuDepositoInput } from '../../types';

export function getSaquesEDepositos(carteiraId: number): Promise<SaqueOuDeposito[]> {
  return api.get<SaqueOuDeposito[]>(`/transferencias?carteira_id=${carteiraId}`);
}

export function registrarSaqueOuDeposito(input: SaqueOuDepositoInput): Promise<{ id: number }> {
  return api.post<{ id: number }>('/transferencias', input);
}

export function desfazerSaqueOuDeposito(id: number): Promise<void> {
  return api.delete<void>(`/transferencias/${id}`);
}
