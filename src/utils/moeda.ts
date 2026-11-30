// Lançar em outra moeda (P2b). O valor oficial é o da moeda da casa (BRL por
// enquanto); o original fica ao lado. Plano: se-controle-workspace,
// docs/planos/p2b-outra-moeda.md.

import type { CotacaoSugerida, EstadoConversao, FonteConversao, MoedaEstrangeira } from '../types';

export const MOEDA_DA_CASA = 'BRL';

export const MOEDAS_ESTRANGEIRAS: { codigo: MoedaEstrangeira; simbolo: string }[] = [
  { codigo: 'USD', simbolo: 'US$' },
  { codigo: 'EUR', simbolo: '€' },
  { codigo: 'GBP', simbolo: '£' },
  // sem centavos; o Intl em pt-BR escreve "JP¥", trocado por "¥"
  { codigo: 'JPY', simbolo: '¥' },
];

/** O Intl em pt-BR escreve "JP¥ 1.500"; aqui fica "¥ 1.500". */
export const ajustarSimbolo = (texto: string) => texto.replace('JP¥', '¥');

export function simboloDaMoeda(codigo: string): string {
  return codigo === MOEDA_DA_CASA ? 'R$' : MOEDAS_ESTRANGEIRAS.find((m) => m.codigo === codigo)?.simbolo ?? codigo;
}

/** "US$ 20,00", "R$ 112,40": sempre no formato brasileiro de números. */
export function formatarEmMoeda(valor: number, moeda: string = MOEDA_DA_CASA): string {
  try {
    return ajustarSimbolo(Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: moeda }));
  } catch {
    return `${moeda} ${Number(valor).toFixed(2)}`;
  }
}

/** Valor na moeda da casa a partir do original e da cotação, em centavos inteiros. */
export function converter(valorOriginal: number, cotacao: number): number {
  return Math.round(valorOriginal * cotacao * 100) / 100;
}

/** Cotação implícita (valor oficial ÷ original), para mostrar. */
export function cotacaoImplicita(valorOficial: number, valorOriginal: number): number | null {
  // 6 casas: o iene vale uns R$ 0,035
  return valorOriginal > 0 ? Math.round((valorOficial / valorOriginal) * 1e6) / 1e6 : null;
}

/**
 * "US$ 1 = R$ 5,62"; moeda que vale menos de R$ 1 (o iene) fica por 100:
 * "¥ 100 = R$ 3,47", como nas casas de câmbio.
 */
export function textoCotacao(moeda: string, cotacao: number): string {
  const unidade = cotacao < 1 ? 100 : 1;
  return `${simboloDaMoeda(moeda)} ${unidade} = ${formatarEmMoeda(cotacao * unidade)}`;
}

/** "US$ 20,00 · R$ 112,40 (US$ 1 = R$ 5,62)" */
export function textoValorDuplo(valorOficial: number, moedaOriginal: string, valorOriginal: number): string {
  const cotacao = cotacaoImplicita(valorOficial, valorOriginal);
  const taxa = cotacao ? ` (${textoCotacao(moedaOriginal, cotacao)})` : '';
  return `${formatarEmMoeda(valorOriginal, moedaOriginal)} · ${formatarEmMoeda(valorOficial)}${taxa}`;
}

/** De onde veio a sugestão, em português, para o aviso. */
export function textoFonteCotacao(c: CotacaoSugerida | null, formatarData: (iso: string) => string = (d) => d): string {
  if (!c || c.cotacao == null) return 'Sem cotação para sugerir: digite quanto deu em reais.';
  const data = c.data_referencia ? ` de ${formatarData(c.data_referencia)}` : '';
  return c.fonte === 'ultima_confirmada'
    ? `Sugestão pela sua última cotação confirmada${data}.`
    : `Sugestão pela PTAX do Banco Central${data}, sem IOF nem tarifa do cartão.`;
}

export type CamposMoeda = {
  moedaOriginal: MoedaEstrangeira | null;
  valorOriginal: number | null;
  conversao: EstadoConversao | null;
  conversaoFonte: FonteConversao | null;
};

export const SEM_MOEDA: CamposMoeda = { moedaOriginal: null, valorOriginal: null, conversao: null, conversaoFonte: null };

/**
 * Mudou o valor original (ou chegou a cotação): enquanto a pessoa não digitou
 * o valor em reais, ele segue a sugestão e fica estimado. Valor confirmado
 * não é tocado.
 */
export function aplicarSugestao<T extends CamposMoeda & { valorParcela: number | null }>(v: T, cotacao: CotacaoSugerida | null): T {
  return aplicarSugestaoEm(v, 'valorParcela', cotacao);
}

/**
 * aplicarSugestao para qualquer campo em reais: valorParcela na compra,
 * valorLiquido na receita (P2b-2).
 */
export function aplicarSugestaoEm<T extends CamposMoeda>(v: T, campo: keyof T & string, cotacao: CotacaoSugerida | null): T {
  if (!v.moedaOriginal || v.conversao === 'confirmada') return v;
  if (v.valorOriginal == null || !cotacao?.cotacao || !cotacao.fonte) return { ...v, conversao: 'estimada' };
  return { ...v, [campo]: converter(v.valorOriginal, cotacao.cotacao), conversao: 'estimada', conversaoFonte: cotacao.fonte };
}

/** A pessoa digitou o valor em reais: passa a ser confirmado por ela. */
export function confirmarManual<T extends CamposMoeda>(v: T): T {
  return v.moedaOriginal ? { ...v, conversao: 'confirmada', conversaoFonte: 'manual' } : v;
}

/**
 * Campos de moeda para a API. Sem moeda estrangeira, manda null (no PUT,
 * null limpa um valor original que existia).
 */
export function moedaParaApi(v: CamposMoeda) {
  if (!v.moedaOriginal || v.valorOriginal == null) {
    return { moeda_original: null, valor_original: null, conversao: null, conversao_fonte: null };
  }
  return {
    moeda_original: v.moedaOriginal,
    valor_original: v.valorOriginal,
    conversao: v.conversao ?? 'estimada',
    conversao_fonte: v.conversaoFonte,
  };
}
