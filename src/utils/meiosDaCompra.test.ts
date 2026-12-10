import { describe, expect, it } from '@jest/globals';
import { dividirEmParcelas, erroDosMeios, meioParcelado, meioVazio, meiosParaApi, paraUmMeio, paraVariosMeios, parcelasDoMeio, valoresDosMeios } from './meiosDaCompra';

const meio = (cartaoContaId: number | null, valor: number | null, extra = {}) => ({ ...meioVazio(), cartaoContaId, valor, ...extra });

describe('compra paga por mais de um meio', () => {
  it('divide as parcelas com os centavos na primeira', () => {
    expect(dividirEmParcelas(100, 3)).toEqual([33.34, 33.33, 33.33]);
    expect(dividirEmParcelas(50, 1)).toEqual([50]);
  });

  it('o último meio fica com o resto', () => {
    expect(valoresDosMeios(150, [meio(1, 100), meio(2, null)])).toEqual([100, 50]);
    expect(valoresDosMeios(150, [meio(1, 50), meio(2, 30), meio(3, null)])).toEqual([50, 30, 70]);
    expect(valoresDosMeios(null, [meio(1, 50), meio(2, null)])).toEqual([50, null]);
  });

  it('usa as parcelas digitadas quando há e a divisão quando não', () => {
    expect(parcelasDoMeio(meio(1, 40, { totalParcelas: '3' }), 40)).toEqual([13.34, 13.33, 13.33]);
    expect(parcelasDoMeio(meio(1, 40, { totalParcelas: '3', parcelas: [13.33, 13.33, 13.34] }), 40)).toEqual([13.33, 13.33, 13.34]);
  });

  it('diz o que falta para salvar', () => {
    expect(erroDosMeios(null, [meio(1, 10), meio(2, null)])).toMatch(/total/);
    expect(erroDosMeios(100, [meio(1, null), meio(2, null)])).toMatch(/meio 1/);
    expect(erroDosMeios(100, [meio(1, 100), meio(2, null)])).toMatch(/passam do total/);
    expect(erroDosMeios(100, [meio(null, 60), meio(2, null)])).toMatch(/conta/);
    expect(erroDosMeios(100, [meio(1, 60), meio(1, null)])).toMatch(/diferente/);
    expect(erroDosMeios(100, [meio(1, 60, { totalParcelas: '2', parcelas: [10, 10] }), meio(2, null)])).toMatch(/parcelas somam/);
    expect(erroDosMeios(100, [meio(1, 60), meio(2, null)])).toBeNull();
  });

  it('monta os meios para a API, com parcelas só quando digitadas', () => {
    expect(meiosParaApi(100, [meio(1, 60), meio(2, null, { totalParcelas: '2', parcelas: [20, 20] })])).toEqual([
      { cartao_conta_id: 1, valor: 60, total_parcelas: 1 },
      { cartao_conta_id: 2, valor: 40, total_parcelas: 2, parcelas: [20, 20] },
    ]);
  });

  it('manda a forma de pagamento do meio quando há, e não manda quando não há', () => {
    const r = meiosParaApi(100, [meio(1, 60, { formaPagamentoId: 7 }), meio(2, null)]);
    expect(r[0]).toMatchObject({ cartao_conta_id: 1, forma_pagamento_id: 7 });
    expect(r[1]).not.toHaveProperty('forma_pagamento_id');
  });
});

describe('à vista ou parcelado no meio', () => {
  it('vale a escolha da tela; sem ela, o número de parcelas', () => {
    expect(meioParcelado(meioVazio())).toBe(false);
    expect(meioParcelado({ ...meioVazio(), totalParcelas: '3' })).toBe(true);
    expect(meioParcelado({ ...meioVazio(), parcelado: true, totalParcelas: '' })).toBe(true);
    expect(meioParcelado({ ...meioVazio(), parcelado: false, totalParcelas: '1' })).toBe(false);
  });
});

describe('passar do formulário para vários meios e voltar', () => {
  const form = { valorParcela: 2500, totalParcelas: '2', cartaoContaId: 7, formaPagamentoId: 3 };

  it('o valor digitado vira o total e o pagamento vira o primeiro meio', () => {
    const r = paraVariosMeios(form, null, [meioVazio(), meioVazio()]);
    expect(r.total).toBe(5000);
    expect(r.meios[0]).toMatchObject({ cartaoContaId: 7, formaPagamentoId: 3, totalParcelas: '2', parcelado: true, valor: null });
    expect(r.meios[1]).toEqual(meioVazio());
  });

  it('não sobrescreve o que já foi preenchido nos meios', () => {
    const preenchido = { ...meioVazio(), cartaoContaId: 9, valor: 100 };
    const r = paraVariosMeios(form, 3000, [preenchido, meioVazio()]);
    expect(r.total).toBe(3000);
    expect(r.meios[0]).toBe(preenchido);
  });

  it('ao voltar, o formulário fica como estava; vazio, recebe o total à vista e o primeiro meio', () => {
    expect(paraUmMeio(form, 9999, [meioVazio()])).toBe(form);
    const vazio = { valorParcela: null, totalParcelas: '1', cartaoContaId: null, formaPagamentoId: null };
    const meio = { ...meioVazio(), cartaoContaId: 4, formaPagamentoId: 6 };
    expect(paraUmMeio(vazio, 800, [meio])).toEqual({ valorParcela: 800, totalParcelas: '1', cartaoContaId: 4, formaPagamentoId: 6 });
  });
});
