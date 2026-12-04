// Regras de tela do estorno. Plano: se-controle-workspace,
// docs/planos/estorno-e-transferencias.md, seção 1. O estorno é uma despesa
// negativa ligada à original (estorno_de_id); o valor estornado que a API
// devolve é sempre positivo.

import type { Compra, CompraParaEstorno, DecisaoMovimentoInput } from '../types';

const centavos = (v: unknown) => Math.round(Number(v ?? 0) * 100);

/** Quanto da despesa ainda pode voltar (nunca negativo). */
export function disponivelParaEstorno(total: number, estornado: number | null | undefined): number {
  return Math.max(0, centavos(total) - centavos(estornado)) / 100;
}

export function podeRegistrarEstorno(
  c: Pick<Compra, 'estorno_de_id' | 'estornado' | 'moeda_original' | 'valor_parcela' | 'total_parcelas' | 'pode_editar'>
): boolean {
  if (!c.pode_editar || c.estorno_de_id || c.moeda_original) return false;
  return disponivelParaEstorno(Number(c.valor_parcela) * c.total_parcelas, c.estornado) > 0;
}

/**
 * Marca da linha na lista de despesas: "estorno" na linha negativa;
 * "estornada" ou "estornada em parte" na original.
 */
export function marcaDeEstorno(x: { estornoDeId: number | null; estornado: number; total: number }): string | undefined {
  if (x.estornoDeId != null) return 'estorno';
  if (centavos(x.estornado) <= 0) return undefined;
  return centavos(x.estornado) >= centavos(x.total) ? 'estornada' : 'estornada em parte';
}

/** Por que a despesa aparece no alto da lista de "De qual compra?". */
export function motivosDaCompraParaEstorno(o: Pick<CompraParaEstorno, 'nome_parecido' | 'mesmo_valor' | 'mesmo_meio'>): string | null {
  const motivos = [o.nome_parecido && 'nome parecido', o.mesmo_valor && 'mesmo valor', o.mesmo_meio && 'mesmo cartão ou conta'].filter(Boolean);
  if (motivos.length === 0) return null;
  const texto = motivos.join(', ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export type EscolhaDeEstorno = { chave: string; rotulo: string; detalhe: string; decisao: DecisaoMovimentoInput };

/**
 * O que concluir quando a despesa escolhida é esta. Se ela já tem um estorno do
 * mesmo valor sem linha do banco, a pessoa precisa dizer se é aquele (liga) ou
 * outro (cria); sem isso, o mesmo dinheiro seria lançado duas vezes.
 */
export function escolhasDoEstorno(
  o: Pick<CompraParaEstorno, 'id' | 'estornos_iguais' | 'cabe_outro'>,
  formatarData: (iso: string) => string
): EscolhaDeEstorno[] {
  const novo = { chave: 'novo', rotulo: 'É outro estorno', detalhe: 'Cria um novo, com a data e a conta do banco.', decisao: { estorno_de: o.id } };
  const iguais = (o.estornos_iguais ?? []).map((e) => ({
    chave: `estorno-${e.id}`,
    rotulo: `É este, registrado em ${formatarData(e.data)}`,
    detalhe: [e.cartao_conta_nome, 'Só liga a linha a ele.'].filter(Boolean).join(' · '),
    decisao: { compra_id: e.id },
  }));
  if (iguais.length === 0) return [novo];
  return o.cabe_outro === false ? iguais : [...iguais, novo];
}

/** Mensagem de erro do valor digitado, ou null quando dá para registrar. */
export function erroNoValorDoEstorno(valor: number | null, disponivel: number, formatar: (v: number) => string): string | null {
  if (valor == null || centavos(valor) <= 0) return 'Informe quanto voltou.';
  if (centavos(valor) > centavos(disponivel)) return `O estorno não pode passar de ${formatar(disponivel)}.`;
  return null;
}
