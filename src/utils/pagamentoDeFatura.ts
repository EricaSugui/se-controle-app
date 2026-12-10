// Pagamento de fatura ligado à fatura que pagou (back 3.62.0). Plano:
// se-controle-workspace, docs/planos/pagamento-de-fatura-unido.md.

import { formatCurrency, formatDate } from './formatters';
import type { FaturaCandidata, FaturaResumida, MovimentoRevisao, SituacaoDaFatura, TipoCartaoConta } from '../types';

/** "Itaú Uniclass, vence 01/11/2026" */
export function rotuloDaFatura(f: FaturaResumida): string {
  return `${f.cartao_nome}, vence ${formatDate(f.data_vencimento)}`;
}

export function textoDaSituacaoDaFatura(r: { situacao: SituacaoDaFatura; falta: number; sobra?: number }): string {
  switch (r.situacao) {
    case 'aberta':
      return 'Em aberto';
    case 'paga_em_parte':
      return `Paga em parte: faltam ${formatCurrency(r.falta)}`;
    case 'paga':
      return 'Paga';
    case 'parcelada':
      return 'Parcelada';
    case 'paga_a_mais':
      return `Paga a mais: sobram ${formatCurrency(r.sobra ?? 0)}`;
  }
}

/** A linha da lista de faturas possíveis: total, o que falta e as pistas. */
export function detalheDaCandidata(c: FaturaCandidata): string {
  const pistas = [c.pelo_nome ? 'o cartão aparece no extrato' : null, c.valor_igual ? 'o valor é o que falta' : null].filter(Boolean);
  return [`Total ${formatCurrency(c.total)}`, textoDaSituacaoDaFatura({ ...c, sobra: 0 }), ...pistas].join(' · ');
}

/** Só a saída de uma conta (não de cartão) se liga à fatura que pagou. */
export function cabeFaturaPaga(m: Pick<MovimentoRevisao, 'valor'>, contaTipo: TipoCartaoConta | string | null | undefined): boolean {
  return Number(m.valor) < 0 && contaTipo !== 'credito';
}
