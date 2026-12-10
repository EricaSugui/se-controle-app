import type { DespesaDoAviso, MotivoDespesaDoAviso } from '../types';

const ROTULOS: Record<MotivoDespesaDoAviso, string> = {
  sem_conta: 'sem cartão/conta',
  mes_sem_combinado: 'mês sem combinado',
  divisao_invalida: 'divisão inválida',
  rateio_nao_soma_100: 'rateio não soma 100%',
};

export function rotuloDoMotivo(motivo: MotivoDespesaDoAviso): string {
  return ROTULOS[motivo] ?? motivo;
}

/** Fora da conta: fica de fora do acerto até ser corrigida, mas continua editável. */
export function ficaForaDaConta(motivo: MotivoDespesaDoAviso): boolean {
  return motivo !== 'rateio_nao_soma_100';
}

export const MAXIMO_DE_DESPESAS_NO_AVISO = 10;

/** As primeiras despesas do aviso e quantas ficaram de fora da lista na tela. */
export function despesasParaMostrar(despesas: DespesaDoAviso[] | undefined, maximo = MAXIMO_DE_DESPESAS_NO_AVISO): { itens: DespesaDoAviso[]; restantes: number } {
  const todas = despesas ?? [];
  return { itens: todas.slice(0, maximo), restantes: Math.max(0, todas.length - maximo) };
}

/** Explicação sob a lista; vazio se nenhuma despesa do aviso fica fora da conta. */
export function dicaDoAviso(despesas: DespesaDoAviso[] | undefined): string | null {
  if (!despesas?.some((d) => ficaForaDaConta(d.motivo))) return null;
  return 'Estas despesas estão fora do acerto e continuam editáveis. Toque numa para corrigir; depois de corrigida, ela entra no próximo acerto.';
}
