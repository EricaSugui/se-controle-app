import { api } from './client';
import type { SaqueOuDeposito, SaqueOuDepositoInput } from '../../types';

export function getSaquesEDepositos(carteiraId: number): Promise<SaqueOuDeposito[]> {
  return api.get<SaqueOuDeposito[]>(`/transferencias?carteira_id=${carteiraId}`);
}

export function registrarSaqueOuDeposito(input: SaqueOuDepositoInput, chaveDeEnvio?: string): Promise<{ id: number }> {
  if (chaveDeEnvio) return api.postWithHeaders<{ id: number }>('/transferencias', input, { 'Idempotency-Key': chaveDeEnvio });
  return api.post<{ id: number }>('/transferencias', input);
}

export function desfazerSaqueOuDeposito(id: number): Promise<void> {
  return api.delete<void>(`/transferencias/${id}`);
}
