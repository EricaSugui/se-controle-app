import { api } from './client';
import type { CartaoConta, CartaoContaInput } from '../../types';

// As carteiras só vêm para quem pede: a maioria das telas trata de banco e cartão.
export async function getCartoesContas(ativo?: boolean, opcoes: { comCarteiras?: boolean } = {}): Promise<CartaoConta[]> {
  const query = ativo !== undefined ? `?ativo=${ativo}` : '';
  const contas = await api.get<CartaoConta[]>(`/cartoes-contas${query}`);
  return opcoes.comCarteiras ? contas : contas.filter((c) => c.tipo !== 'dinheiro');
}

// na carteira só mudam o saldo de partida e quem pode lançar
export type MudancaNaCarteira = { saldo_base: number; saldo_base_data: string } | { gestores_ids: number[] };

export function updateCarteira(id: number, mudanca: MudancaNaCarteira): Promise<CartaoConta> {
  return api.put<CartaoConta>(`/cartoes-contas/${id}`, mudanca);
}

export function createCartaoConta(input: CartaoContaInput): Promise<CartaoConta> {
  return api.post<CartaoConta>('/cartoes-contas', input);
}

export function updateCartaoConta(id: number, input: CartaoContaInput): Promise<CartaoConta> {
  return api.put<CartaoConta>(`/cartoes-contas/${id}`, input);
}

export function ativarCartaoConta(id: number): Promise<CartaoConta> {
  return api.patch<CartaoConta>(`/cartoes-contas/${id}/ativar`);
}

export function desativarCartaoConta(id: number): Promise<CartaoConta> {
  return api.patch<CartaoConta>(`/cartoes-contas/${id}/desativar`);
}
