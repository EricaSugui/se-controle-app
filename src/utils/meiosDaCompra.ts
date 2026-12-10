// Compra paga por mais de um meio (docs/planos/compra-paga-por-dois-meios.md, no workspace).
// O total é informado; os meios, menos o último, têm valor; o último fica com o resto.

export const MAXIMO_DE_MEIOS = 3;

export type MeioRascunho = {
  cartaoContaId: number | null;
  /** Forma de pagamento: a que combina com a conta, escolhida ao trocar a conta; undefined = a que a parte já tinha. */
  formaPagamentoId?: number | null;
  /** Último meio: ignorado, vale o resto. */
  valor: number | null;
  totalParcelas: string;
  /** À vista ou parcelado, como escolhido na tela; undefined = pelo número de parcelas. */
  parcelado?: boolean;
  /** Valores digitados à mão, um por parcela; null = divisão automática. */
  parcelas: number[] | null;
};

export const meioVazio = (): MeioRascunho => ({ cartaoContaId: null, valor: null, totalParcelas: '1', parcelas: null });

const vazio = (m: MeioRascunho) => m.cartaoContaId === null && m.formaPagamentoId == null && m.valor === null && Number(m.totalParcelas) <= 1;

type PagamentoDoForm = {
  valorParcela: number | null;
  totalParcelas: string;
  cartaoContaId: number | null;
  formaPagamentoId: number | null;
};

/**
 * Ao passar para vários meios: o valor digitado vira o total (parcela x parcelas) e a conta, a
 * forma e as parcelas viram o primeiro meio, cujo valor a pessoa diz. Nada do que já foi
 * preenchido nos meios é sobrescrito.
 */
export function paraVariosMeios(form: PagamentoDoForm, total: number | null, meios: MeioRascunho[]): { total: number | null; meios: MeioRascunho[] } {
  const quantas = Math.max(1, Math.floor(Number(form.totalParcelas)) || 1);
  const doForm = form.valorParcela == null ? null : emReais(emCentavos(form.valorParcela) * quantas);
  const primeiro: MeioRascunho = vazio(meios[0])
    ? { ...meios[0], cartaoContaId: form.cartaoContaId, formaPagamentoId: form.formaPagamentoId, totalParcelas: String(quantas), parcelado: quantas > 1 }
    : meios[0];
  return { total: total ?? doForm, meios: [primeiro, ...meios.slice(1)] };
}

/**
 * Ao voltar para um meio só: o total vira o valor à vista, e a conta e a forma do primeiro meio
 * vêm para o formulário. O que o formulário já tinha prevalece.
 */
export function paraUmMeio<T extends PagamentoDoForm>(form: T, total: number | null, meios: MeioRascunho[]): T {
  if (form.valorParcela != null) return form;
  const m = meios[0];
  return {
    ...form,
    valorParcela: total,
    totalParcelas: '1',
    cartaoContaId: form.cartaoContaId ?? m?.cartaoContaId ?? null,
    formaPagamentoId: form.formaPagamentoId ?? m?.formaPagamentoId ?? null,
  };
}

const emCentavos = (v: number) => Math.round(v * 100);
const emReais = (c: number) => c / 100;

/** Divide em parcelas; a primeira absorve os centavos que sobram (33,34 + 33,33 + 33,33). */
export function dividirEmParcelas(valor: number, quantas: number): number[] {
  const c = emCentavos(valor);
  const base = Math.floor(c / quantas);
  return Array.from({ length: quantas }, (_, i) => emReais(i === 0 ? c - base * (quantas - 1) : base));
}

/** O meio está parcelado na tela: pela escolha da pessoa ou, sem ela, por ter mais de uma parcela. */
export const meioParcelado = (m: MeioRascunho): boolean => m.parcelado ?? Number(m.totalParcelas) > 1;

const quantasParcelas = (m: MeioRascunho) => Math.max(1, Math.floor(Number(m.totalParcelas)) || 1);

/** O valor de cada meio: o último é o que falta do total (nunca negativo). */
export function valoresDosMeios(total: number | null, meios: MeioRascunho[]): (number | null)[] {
  if (total == null) return meios.map((m, i) => (i < meios.length - 1 ? m.valor : null));
  const antes = meios.slice(0, -1).reduce((s, m) => s + emCentavos(m.valor ?? 0), 0);
  return meios.map((m, i) => (i < meios.length - 1 ? m.valor : emReais(emCentavos(total) - antes)));
}

/** As parcelas de um meio: as digitadas ou a divisão automática. */
export function parcelasDoMeio(meio: MeioRascunho, valor: number | null): number[] {
  if (valor == null || valor <= 0) return [];
  const n = quantasParcelas(meio);
  if (meio.parcelas && meio.parcelas.length === n) return meio.parcelas;
  return dividirEmParcelas(valor, n);
}

/** O que falta para salvar, em palavras; null quando está tudo certo. */
export function erroDosMeios(total: number | null, meios: MeioRascunho[]): string | null {
  if (total == null || total <= 0) return 'Informe o total da compra.';
  if (meios.length < 2) return 'Use pelo menos dois meios.';
  const valores = valoresDosMeios(total, meios);
  for (let i = 0; i < meios.length; i++) {
    const v = valores[i];
    if (v == null || v <= 0) return i === meios.length - 1 ? 'Os primeiros meios já passam do total.' : `Informe o valor do meio ${i + 1}.`;
    if (meios[i].cartaoContaId == null) return `Escolha a conta ou o cartão do meio ${i + 1}.`;
    const soma = parcelasDoMeio(meios[i], v).reduce((s, p) => s + emCentavos(p), 0);
    if (soma !== emCentavos(v)) {
      return `Meio ${i + 1}: as parcelas somam ${emReais(soma).toFixed(2).replace('.', ',')} e o meio é ${v.toFixed(2).replace('.', ',')}.`;
    }
  }
  const contas = meios.map((m) => m.cartaoContaId);
  if (new Set(contas).size !== contas.length) return 'Cada meio precisa ser uma conta ou cartão diferente.';
  return null;
}

/** Os meios no formato da API. */
export function meiosParaApi(total: number, meios: MeioRascunho[]) {
  const valores = valoresDosMeios(total, meios);
  return meios.map((m, i) => ({
    cartao_conta_id: m.cartaoContaId,
    ...(m.formaPagamentoId !== undefined ? { forma_pagamento_id: m.formaPagamentoId } : {}),
    valor: valores[i] as number,
    total_parcelas: quantasParcelas(m),
    ...(m.parcelas ? { parcelas: m.parcelas } : {}),
  }));
}
