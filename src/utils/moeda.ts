// Lançar em outra moeda (P2b). O valor oficial é o da moeda da casa (BRL por
// enquanto); o original fica ao lado. Plano: se-controle-workspace,
// docs/planos/p2b-outra-moeda.md.

import type { CotacaoSugerida, EstadoConversao, FonteConversao, MoedaEstrangeira } from '../types';

// Moeda de uma casa sem moeda informada (todas as casas antigas): reais
export const MOEDA_DA_CASA = 'BRL';

/** Todas as moedas aceitas. A da casa é a oficial; as outras viram "outra moeda" do lançamento. */
export const MOEDAS: { codigo: MoedaEstrangeira; simbolo: string; nome: string }[] = [
  { codigo: 'BRL', simbolo: 'R$', nome: 'Real' },
  { codigo: 'USD', simbolo: 'US$', nome: 'Dólar' },
  { codigo: 'EUR', simbolo: '€', nome: 'Euro' },
  { codigo: 'GBP', simbolo: '£', nome: 'Libra' },
  // sem centavos; o Intl em pt-BR escreve "JP¥", trocado por "¥"
  { codigo: 'JPY', simbolo: '¥', nome: 'Iene' },
];

/** As moedas que não são reais (compatibilidade). */
export const MOEDAS_ESTRANGEIRAS = MOEDAS.filter((m) => m.codigo !== 'BRL');

/**
 * Opções do seletor de moeda de um lançamento: a primeira (codigo null) é a
 * moeda da casa, e as outras são "outra moeda".
 */
export function opcoesDeMoeda(moedaDaCasa: string = MOEDA_DA_CASA): { codigo: MoedaEstrangeira | null; simbolo: string }[] {
  return [{ codigo: null, simbolo: simboloDaMoeda(moedaDaCasa) }, ...MOEDAS.filter((m) => m.codigo !== moedaDaCasa)];
}

const PLURAL_DA_MOEDA: Record<string, string> = { BRL: 'reais', USD: 'dólares', EUR: 'euros', GBP: 'libras', JPY: 'ienes' };

/** "reais", "dólares"... para frases como "digite quanto deu em reais". */
export const nomeDaMoeda = (codigo: string) => PLURAL_DA_MOEDA[codigo] ?? codigo;

/** O Intl em pt-BR escreve "JP¥ 1.500"; aqui fica "¥ 1.500". */
export const ajustarSimbolo = (texto: string) => texto.replace('JP¥', '¥');

export function simboloDaMoeda(codigo: string): string {
  return MOEDAS.find((m) => m.codigo === codigo)?.simbolo ?? codigo;
}

/** "US$ 20,00", "R$ 112,40": sempre no formato brasileiro de números. */
export function formatarEmMoeda(valor: number, moeda: string = MOEDA_DA_CASA): string {
  try {
    return ajustarSimbolo(Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: moeda }));
  } catch {
    return `${moeda} ${Number(valor).toFixed(2)}`;
  }
}

/**
 * Valor na moeda da casa a partir do original e da cotação, em centavos
 * inteiros (sem casas decimais se a moeda da casa é o iene).
 */
export function converter(valorOriginal: number, cotacao: number, moedaDaCasa: string = MOEDA_DA_CASA): number {
  const fator = moedaDaCasa === 'JPY' ? 1 : 100;
  return Math.round(valorOriginal * cotacao * fator) / fator;
}

/** Cotação implícita (valor oficial ÷ original), para mostrar. */
export function cotacaoImplicita(valorOficial: number, valorOriginal: number): number | null {
  // 6 casas: o iene vale uns R$ 0,035
  return valorOriginal > 0 ? Math.round((valorOficial / valorOriginal) * 1e6) / 1e6 : null;
}

/**
 * "US$ 1 = R$ 5,62"; moeda que vale menos de 1 da moeda da casa (o iene)
 * fica por 100: "¥ 100 = R$ 3,47", como nas casas de câmbio.
 */
export function textoCotacao(moeda: string, cotacao: number, moedaDaCasa: string = MOEDA_DA_CASA): string {
  const unidade = cotacao < 1 ? 100 : 1;
  return `${simboloDaMoeda(moeda)} ${unidade} = ${formatarEmMoeda(cotacao * unidade, moedaDaCasa)}`;
}

/** "US$ 20,00 · R$ 112,40 (US$ 1 = R$ 5,62)" */
export function textoValorDuplo(valorOficial: number, moedaOriginal: string, valorOriginal: number, moedaDaCasa: string = MOEDA_DA_CASA): string {
  const cotacao = cotacaoImplicita(valorOficial, valorOriginal);
  const taxa = cotacao ? ` (${textoCotacao(moedaOriginal, cotacao, moedaDaCasa)})` : '';
  return `${formatarEmMoeda(valorOriginal, moedaOriginal)} · ${formatarEmMoeda(valorOficial, moedaDaCasa)}${taxa}`;
}

/** De onde veio a sugestão, em português, para o aviso. */
export function textoFonteCotacao(c: CotacaoSugerida | null, formatarData: (iso: string) => string = (d) => d, moedaDaCasa: string = MOEDA_DA_CASA): string {
  if (!c || c.cotacao == null) return `Sem cotação para sugerir: digite quanto deu em ${nomeDaMoeda(moedaDaCasa)}.`;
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
export function aplicarSugestao<T extends CamposMoeda & { valorParcela: number | null }>(v: T, cotacao: CotacaoSugerida | null, moedaDaCasa: string = MOEDA_DA_CASA): T {
  return aplicarSugestaoEm(v, 'valorParcela', cotacao, moedaDaCasa);
}

/**
 * aplicarSugestao para qualquer campo em reais: valorParcela na compra,
 * valorLiquido na receita (P2b-2).
 */
export function aplicarSugestaoEm<T extends CamposMoeda>(v: T, campo: keyof T & string, cotacao: CotacaoSugerida | null, moedaDaCasa: string = MOEDA_DA_CASA): T {
  if (!v.moedaOriginal || v.conversao === 'confirmada') return v;
  if (v.valorOriginal == null || !cotacao?.cotacao || !cotacao.fonte) return { ...v, conversao: 'estimada' };
  return { ...v, [campo]: converter(v.valorOriginal, cotacao.cotacao, moedaDaCasa), conversao: 'estimada', conversaoFonte: cotacao.fonte };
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

/** Moeda que o país sugere ao criar uma casa; "várias" (ZZ) não sugere nada. */
export function moedaSugeridaPeloPais(pais: string): MoedaEstrangeira | null {
  return ({ BR: 'BRL', US: 'USD', JP: 'JPY' } as Record<string, MoedaEstrangeira>)[pais] ?? null;
}

/** Moeda em que a conta opera; contas antigas, sem o campo, são em reais. */
export const moedaDaConta = (conta: { moeda?: string | null }): string => conta.moeda ?? MOEDA_DA_CASA;

/** Só as contas da moeda da casa: a despesa ou receita liga a conta na mesma moeda. */
export function contasDaMoeda<T extends { moeda?: string | null }>(contas: T[], moeda: string = MOEDA_DA_CASA): T[] {
  return contas.filter((c) => moedaDaConta(c) === moeda);
}

/** "Em dólar", "Em euro"...: para a lista de contas; vazio para reais. */
export function rotuloMoedaDaConta(conta: { moeda?: string | null }): string {
  const m = moedaDaConta(conta);
  if (m === MOEDA_DA_CASA) return '';
  const nome = MOEDAS.find((x) => x.codigo === m)?.nome ?? m;
  return `${nome} (${simboloDaMoeda(m)})`;
}
