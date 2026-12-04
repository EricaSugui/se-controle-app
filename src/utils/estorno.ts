// Regras de tela do estorno. Plano: se-controle-workspace,
// docs/planos/estorno-e-transferencias.md, seção 1. O estorno é uma despesa
// negativa ligada à original (estorno_de_id); o valor estornado que a API
// devolve é sempre positivo.

import type { Compra, CompraParaEstorno, DecisaoMovimentoInput, Parcela } from '../types';

const centavos = (v: unknown) => Math.round(Number(v ?? 0) * 100);

/** Quanto da despesa ainda pode voltar (nunca negativo). */
export function disponivelParaEstorno(total: number, estornado: number | null | undefined): number {
  return Math.max(0, centavos(total) - centavos(estornado)) / 100;
}

/** O lançamento é um estorno (ligado a uma compra ou ainda a identificar)? */
export const ehEstorno = (c: Pick<Compra, 'estorno_de_id' | 'estorno_a_identificar'>) =>
  c.estorno_de_id != null || c.estorno_a_identificar === true;

export function podeRegistrarEstorno(
  c: Pick<Compra, 'estorno_de_id' | 'estorno_a_identificar' | 'estornado' | 'moeda_original' | 'valor_parcela' | 'total_parcelas' | 'pode_editar'>
): boolean {
  if (!c.pode_editar || ehEstorno(c) || c.moeda_original) return false;
  return disponivelParaEstorno(Number(c.valor_parcela) * c.total_parcelas, c.estornado) > 0;
}

export const textoParcelasCanceladas = (n: number) => `${n} ${n === 1 ? 'parcela cancelada' : 'parcelas canceladas'}`;

/**
 * Marca da linha na lista de despesas: "estorno" (ou "a identificar") na linha
 * negativa; na original, "estornada", "estornada em parte" e as canceladas.
 */
export function marcaDeEstorno(x: {
  estornoDeId: number | null;
  aIdentificar?: boolean;
  estornado: number;
  total: number;
  canceladas?: number;
}): string | undefined {
  if (x.aIdentificar) return 'estorno a identificar';
  if (x.estornoDeId != null) return 'estorno';
  const marcas = [
    centavos(x.estornado) > 0 && (centavos(x.estornado) >= centavos(x.total) ? 'estornada' : 'estornada em parte'),
    !!x.canceladas && textoParcelasCanceladas(x.canceladas),
  ].filter(Boolean);
  return marcas.length > 0 ? marcas.join(' · ') : undefined;
}

type CompraParcelada = Pick<Compra, 'estorno_de_id' | 'estorno_a_identificar' | 'total_parcelas' | 'pode_editar' | 'parcelas_canceladas'>;

export const podeCancelarParcelas = (c: CompraParcelada) =>
  c.pode_editar && !ehEstorno(c) && c.total_parcelas > 1 && !c.parcelas_canceladas;

/**
 * De qual parcela em diante dá para cancelar (da 2ª; se nada será cobrado, o
 * caso é excluir). Sugerida: a primeira que ainda não saiu do caixa.
 */
export function opcoesDeCancelamento(parcelas: Pick<Parcela, 'numero_parcela' | 'data_caixa'>[], hoje: string) {
  const opcoes = parcelas.filter((p) => p.numero_parcela >= 2);
  const sugerida = opcoes.find((p) => p.data_caixa.slice(0, 10) > hoje) ?? opcoes[opcoes.length - 1];
  return opcoes.map((p) => ({ numero: p.numero_parcela, data: p.data_caixa.slice(0, 10), sugerida: p === sugerida }));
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
