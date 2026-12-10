import { api } from './client';
import type { AjusteDaCarteira, CartaoConta, CartaoContaInput } from '../../types';

// As carteiras só vêm para quem pede: a maioria das telas trata de banco e cartão.
export async function getCartoesContas(ativo?: boolean, opcoes: { comCarteiras?: boolean } = {}): Promise<CartaoConta[]> {
  const query = ativo !== undefined ? `?ativo=${ativo}` : '';
  const contas = await api.get<CartaoConta[]>(`/cartoes-contas${query}`);
  return opcoes.comCarteiras ? contas : contas.filter((c) => c.tipo !== 'dinheiro');
}

/** O saldo de uma carteira que ficou negativo depois de um lançamento; null se não ficou ou não se sabe. */
export async function saldoNegativoDaCarteira(contaId: number | null | undefined): Promise<number | null> {
  if (contaId == null) return null;
  const contas = await getCartoesContas(undefined, { comCarteiras: true }).catch(() => []);
  const carteira = contas.find((c) => c.id === contaId && c.tipo === 'dinheiro');
  return carteira?.saldo_atual != null && carteira.saldo_atual < 0 ? carteira.saldo_atual : null;
}

// na carteira só mudam o saldo de partida e quem pode lançar
export type MudancaNaCarteira = { saldo_base: number; saldo_base_data: string } | { gestores_ids: number[] };

export function updateCarteira(id: number, mudanca: MudancaNaCarteira): Promise<CartaoConta> {
  return api.put<CartaoConta>(`/cartoes-contas/${id}`, mudanca);
}

/** As últimas correções do valor na mão; vazio com o back que ainda não guarda o histórico. */
export async function getAjustesDaCarteira(id: number): Promise<AjusteDaCarteira[]> {
  return api.get<AjusteDaCarteira[]>(`/cartoes-contas/${id}/ajustes-da-carteira`).catch(() => []);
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
