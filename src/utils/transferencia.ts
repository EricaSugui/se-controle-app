// Transferência entre contas na revisão do extrato. Entre contas de titulares
// diferentes é um repasse.

import { formatDate } from './formatters';
import type { ContaDeTransferencia, DecisaoMovimentoInput, MovimentoRevisao, ParDeTransferencia, SugestaoMovimento, TransferenciaRegistrada } from '../types';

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

/** "Transferência para Nubank": o par, visto da linha desta conta. */
export const tituloDoPar = (m: Pick<MovimentoRevisao, 'valor'>, p: ParDeTransferencia) =>
  tituloDaTransferencia(Number(m.valor) < 0 ? 'para' : 'de', { repasse: p.repasse, outra_conta_nome: p.conta_nome, outra_titular_nome: p.titular_nome });

export function textoDoPar(p: ParDeTransferencia): string {
  const dias = p.dias_de_diferenca;
  return `${formatDate(p.data)}${dias > 0 ? ` (${dias} ${dias === 1 ? 'dia' : 'dias'} de diferença)` : ''} · ${p.titulo}`;
}

export type ParParaConfirmar = { movimento: MovimentoRevisao; par: ParDeTransferencia };

/**
 * Os pares das linhas do lote: os que não têm dúvida, separados em
 * transferências e repasses, e as linhas com mais de um par possível.
 */
export function paresDaImportacao(movimentos: MovimentoRevisao[]) {
  const comPar = movimentos.filter((m) => (m.pares_de_transferencia?.length ?? 0) > 0);
  const certos = comPar
    .filter((m) => m.pares_de_transferencia!.length === 1 && m.pares_de_transferencia![0].unico)
    .map((movimento) => ({ movimento, par: movimento.pares_de_transferencia![0] }));
  return {
    transferencias: certos.filter((c) => !c.par.repasse),
    repasses: certos.filter((c) => c.par.repasse),
    aEscolher: comPar.filter((m) => !certos.some((c) => c.movimento.id === m.id)),
  };
}

export type EscolhaInicial = { transferenciaId: number | null; contaId: number | null; parId?: number | null };

/**
 * O que já vem marcado ao abrir o passo: a transferência que espera esta linha,
 * quando é uma só; havendo registradas, nenhuma conta nova (evita duplicar);
 * o mesmo vale para o par achado em outro extrato; senão a conta da sugestão,
 * ou a única da mesma pessoa (repasse não vem marcado).
 */
export function escolhaInicial(
  m: Pick<MovimentoRevisao, 'transferencias_registradas' | 'pares_de_transferencia'>,
  contas: ContaDeTransferencia[],
  sugestao?: SugestaoMovimento | null
): EscolhaInicial {
  const registradas = m.transferencias_registradas ?? [];
  if (sugestao?.decisao === 'transferencia' && 'transferencia_id' in sugestao) {
    return { transferenciaId: sugestao.transferencia_id, contaId: null };
  }
  if (sugestao?.decisao === 'transferencia' && 'par_movimento_id' in sugestao) {
    return { transferenciaId: null, contaId: null, parId: sugestao.par_movimento_id };
  }
  const sugerida = sugestao?.decisao === 'transferencia' && 'conta_id' in sugestao ? sugestao.conta_id : null;
  if (sugerida == null && registradas.length > 0) {
    return { transferenciaId: registradas.length === 1 ? registradas[0].id : null, contaId: null };
  }
  const pares = m.pares_de_transferencia ?? [];
  if (sugerida == null && pares.length > 0) {
    return { transferenciaId: null, contaId: null, parId: pares.length === 1 && pares[0].unico ? pares[0].movimento_id : null };
  }
  const proprias = contas.filter((c) => !c.repasse);
  return { transferenciaId: null, contaId: sugerida ?? (proprias.length === 1 ? proprias[0].id : null) };
}

export function decisaoDaEscolha(e: EscolhaInicial): DecisaoMovimentoInput | null {
  if (e.transferenciaId != null) return { transferencia_id: e.transferenciaId };
  if (e.parId != null) return { transferencia_par: { movimento_id: e.parId } };
  return e.contaId != null ? { transferencia_nova: { conta_id: e.contaId } } : null;
}
