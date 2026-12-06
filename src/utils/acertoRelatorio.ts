import type { AcertoPeriodo, AcertoRelatorioResumo } from '@/src/types';
/** A confirmação tem hora: o dia é o do aparelho, não o de UTC. */
export const dataDoAcerto = (instante: string) => new Date(instante).toLocaleDateString('pt-BR');

export function tituloDoPeriodo(periodo: Pick<AcertoPeriodo, 'anterior'>): string {
  return periodo.anterior
    ? `Contas desde o acerto de ${dataDoAcerto(periodo.anterior.confirmado_em)}`
    : 'Primeiro acerto: contas desde o começo';
}

/** O valor e a legenda de um acerto na lista; sem o período, o acumulado. */
export function resumoNaLista(acerto: AcertoRelatorioResumo): { valor: number; legenda: string } {
  if (acerto.total_periodo === undefined) return { valor: acerto.total, legenda: 'Total acumulado' };
  return {
    valor: acerto.total_periodo,
    legenda: acerto.anterior_em ? `Despesas desde ${dataDoAcerto(acerto.anterior_em)}` : 'Despesas desde o começo',
  };
}

export function situacaoDoSaldo(saldo: number, dinheiro: (v: number) => string): string {
  if (Math.round(saldo * 100) === 0) return 'Acertado';
  return `${saldo > 0 ? 'A receber' : 'A pagar'} ${dinheiro(Math.abs(saldo))}`;
}

export function textoDoResumo(x: AcertoPeriodo['participantes'][number], dinheiro: (v: number) => string): string {
  const acerto = x.pagamentos === 0 ? '' : ` · ${x.pagamentos > 0 ? 'Pagou' : 'Recebeu'} em acerto ${dinheiro(Math.abs(x.pagamentos))}`;
  return `Antes: ${situacaoDoSaldo(x.saldo_anterior, dinheiro).toLowerCase()} · Pagou ${dinheiro(x.desembolsado)} · Parte nas despesas ${dinheiro(x.devido)}${acerto}`;
}

export function textoDaMudanca(m: AcertoPeriodo['mudancas'][number], dinheiro: (v: number) => string): string {
  return `Era ${dinheiro(m.valor_anterior)}, ${m.valor === null ? 'foi excluída' : `agora ${dinheiro(m.valor)}`}`;
}

export function criarChaveIdempotencia(): string {
  const agora = Date.now().toString(36);
  const aleatorio = Math.random().toString(36).slice(2);
  return `acerto-${agora}-${aleatorio}`;
}
