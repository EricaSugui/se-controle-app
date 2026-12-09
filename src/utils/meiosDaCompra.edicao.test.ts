import { describe, expect, it } from '@jest/globals';
import { erroDosMeios, meiosParaApi } from './meiosDaCompra';

describe('editar o conjunto: meios com id', () => {
  it('as parcelas lidas do servidor fecham com o meio', () => {
    const meios = [
      { cartaoContaId: 1, valor: 60, totalParcelas: '1', parcelas: null },
      { cartaoContaId: 2, valor: 40, totalParcelas: '3', parcelas: [13.33, 13.33, 13.34] },
    ];
    expect(erroDosMeios(100, meios)).toBeNull();
    expect(meiosParaApi(100, meios)[1]).toEqual({ cartao_conta_id: 2, valor: 40, total_parcelas: 3, parcelas: [13.33, 13.33, 13.34] });
  });

  it('mudar o total muda só o resto; as parcelas digitadas do último deixam de fechar e a tela avisa', () => {
    const meios = [
      { cartaoContaId: 1, valor: 60, totalParcelas: '1', parcelas: null },
      { cartaoContaId: 2, valor: 40, totalParcelas: '3', parcelas: [13.33, 13.33, 13.34] },
    ];
    expect(erroDosMeios(110, meios)).toMatch(/parcelas somam/);
  });
});
