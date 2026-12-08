// Carteira de dinheiro vivo: o que a tela de despesa oferece e o que mostra.
// A conta 'dinheiro' vem do back só para quem é titular ou foi autorizado.

import type { CartaoConta, FormaPagamento } from '@/src/types';

export const ehCarteira = (conta: Pick<CartaoConta, 'tipo'> | undefined): boolean => conta?.tipo === 'dinheiro';

/** No seletor de conta só entra a própria carteira; a dos outros é "dinheiro de quem?". */
export function contasDoSeletor(contas: CartaoConta[]): CartaoConta[] {
  return contas.filter((c) => !ehCarteira(c) || c.papel === 'titular');
}

/** A própria carteira e as de pessoas da casa que autorizaram. Contas já na moeda da casa. */
export function carteirasDaDespesa(contas: CartaoConta[], membrosIds: number[]) {
  const carteiras = contas.filter(ehCarteira);
  return {
    minha: carteiras.find((c) => c.papel === 'titular') ?? null,
    deOutros: carteiras.filter((c) => c.papel === 'gestor' && membrosIds.includes(c.titular_id)),
  };
}

/**
 * A conta que fica ao trocar a forma de pagamento: dinheiro solta a conta do
 * banco ou cartão (o back põe a carteira); as outras formas soltam a carteira.
 */
export function contaAoTrocarForma(
  contaId: number | null,
  forma: FormaPagamento | undefined,
  contas: CartaoConta[]
): number | null {
  if (contaId === null) return null;
  const carteira = ehCarteira(contas.find((c) => c.id === contaId));
  return carteira === (forma?.usa_carteira === true) ? contaId : null;
}

export const AVISO_SALDO_NEGATIVO = 'Saldo negativo: falta lançar um dinheiro que entrou ou corrigir o valor na mão.';

/** Data de hoje no aparelho, AAAA-MM-DD. */
export function hojeLocal(agora: Date = new Date()): string {
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;
}
