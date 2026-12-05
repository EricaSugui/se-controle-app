// Transferência entre contas na revisão do extrato. Entre contas de titulares
// diferentes é um repasse.

import { formatDate } from './formatters';
import type { ContaDeTransferencia, DecisaoMovimentoInput, MovimentoRevisao, SugestaoMovimento, TransferenciaRegistrada } from '../types';

/** Só em linha de conta; `contas` ausente é um backend anterior à transferência. */
export const cabeTransferencia = (contas: ContaDeTransferencia[] | undefined, contaTipo: string | null) =>
  contas !== undefined && contaTipo !== 'credito';

/** "para Nubank" na saída, "de Nubank" na entrada. */
export const textoDoOutroLado = (sentido: 'para' | 'de', nome: string | null) => `${sentido} ${nome ?? 'outra conta'}`;

/** "Transferência para Nubank" ou "Repasse de Bia (Corrente)". */
export function tituloDaTransferencia(
  sentido: 'para' | 'de',
  t: { repasse: boolean; outra_conta_nome: string | null; outra_titular_nome: string }
): string {
  if (!t.repasse) return `Transferência ${textoDoOutroLado(sentido, t.outra_conta_nome)}`;
  return `Repasse ${sentido} ${t.outra_titular_nome}${t.outra_conta_nome ? ` (${t.outra_conta_nome})` : ''}`;
}

export function textoDaRegistrada(t: TransferenciaRegistrada, saida: boolean): { titulo: string; detalhe: string } {
  const dias = t.dias_de_diferenca;
  return {
    titulo: tituloDaTransferencia(saida ? 'para' : 'de', t),
    detalhe: `${formatDate(t.data)}${dias > 0 ? ` (${dias} ${dias === 1 ? 'dia' : 'dias'} de diferença)` : ''}`,
  };
}

export type EscolhaInicial = { transferenciaId: number | null; contaId: number | null };

/**
 * O que já vem marcado ao abrir o passo: a transferência que espera esta linha,
 * quando é uma só; havendo registradas, nenhuma conta nova (evita duplicar);
 * senão a conta da sugestão, ou a única da mesma pessoa (repasse não vem marcado).
 */
export function escolhaInicial(
  m: Pick<MovimentoRevisao, 'transferencias_registradas'>,
  contas: ContaDeTransferencia[],
  sugestao?: SugestaoMovimento | null
): EscolhaInicial {
  const registradas = m.transferencias_registradas ?? [];
  if (sugestao?.decisao === 'transferencia' && 'transferencia_id' in sugestao) {
    return { transferenciaId: sugestao.transferencia_id, contaId: null };
  }
  const sugerida = sugestao?.decisao === 'transferencia' && 'conta_id' in sugestao ? sugestao.conta_id : null;
  if (sugerida == null && registradas.length > 0) {
    return { transferenciaId: registradas.length === 1 ? registradas[0].id : null, contaId: null };
  }
  const proprias = contas.filter((c) => !c.repasse);
  return { transferenciaId: null, contaId: sugerida ?? (proprias.length === 1 ? proprias[0].id : null) };
}

export function decisaoDaEscolha(e: EscolhaInicial): DecisaoMovimentoInput | null {
  if (e.transferenciaId != null) return { transferencia_id: e.transferenciaId };
  return e.contaId != null ? { transferencia_nova: { conta_id: e.contaId } } : null;
}
