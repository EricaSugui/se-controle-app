import { getCompra, substituirCompra, updateCompra } from '../services/api/compras';
import type { CompraInput, DespesaParaVincular } from '@/src/types';

// Na revisão do extrato, a despesa que a pessoa achou na busca pode ter valor
// diferente do banco. Corrigir o valor: se ainda não foi acertada, edita; se já
// foi, substitui (cancela e cria outra; o acerto seguinte ajusta a diferença).
// Plano: docs/planos/acerto-relatorio-e-avisos.md (entrega 4).

/** Só despesa à vista: numa parcelada o banco mostra uma parcela, não o total. */
export function podeCorrigirValor(d: Pick<DespesaParaVincular, 'total_parcelas' | 'moeda_original'>): boolean {
  return d.total_parcelas === 1 && !d.moeda_original;
}

/** Quanto a linha do banco diz a mais (positivo) ou a menos (negativo) que a despesa. */
export function diferencaDeValor(valorDaLinha: number, valorDaDespesa: number): number {
  return Math.round((Math.abs(valorDaLinha) - valorDaDespesa) * 100) / 100;
}

/** Texto da etapa: o que foi lançado, o que o banco cobrou e o que acontece ao corrigir. */
export function textoDaCorrecao(d: Pick<DespesaParaVincular, 'acertada'>, valorDaLinha: number, valorDaDespesa: number, formatar: (v: number) => string): string {
  const base = `Lançada por ${formatar(valorDaDespesa)}; o banco cobrou ${formatar(Math.abs(valorDaLinha))}.`;
  return d.acertada
    ? `${base} Ela já entrou num acerto: ao corrigir, a despesa antiga é cancelada e entra outra com o valor do banco; o próximo acerto ajusta a diferença.`
    : `${base} Ao corrigir, o valor da despesa passa a ser o do banco.`;
}

/** Corrige o valor e devolve o id da despesa que deve ser ligada à linha. */
export async function corrigirValorDaDespesa(
  d: Pick<DespesaParaVincular, 'id' | 'acertada'>,
  novoValor: number,
  chaveDeEnvio: string
): Promise<number> {
  if (d.acertada) return (await substituirCompra(d.id, novoValor, chaveDeEnvio)).id;
  const c = await getCompra(d.id);
  const entrada: CompraInput = {
    casa_id: c.casa_id, pessoa_id: c.pessoa_id, categoria_id: c.categoria_id, descricao: c.descricao,
    cartao_conta_id: c.cartao_conta_id, forma_pagamento_id: c.forma_pagamento_id, data: c.data,
    competencia: c.competencia, total_parcelas: c.total_parcelas, valor_parcela: novoValor,
    despesa_fixa_id: c.despesa_fixa_id, competencia_referencia: c.competencia_referencia, acerto_eixo: c.acerto_eixo,
  };
  await updateCompra(d.id, entrada);
  return d.id;
}
