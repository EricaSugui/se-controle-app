import { describe, expect, it } from '@jest/globals';
import { despesasParaMostrar, dicaDoAviso, ficaForaDaConta, rotuloDoMotivo } from './avisoDoAcerto';
import type { DespesaDoAviso } from '../types';

const d = (id: number, motivo: DespesaDoAviso['motivo'] = 'sem_conta'): DespesaDoAviso =>
  ({ compra_id: id, data: '2026-11-27', descricao: `D${id}`, valor: 10, motivo });

describe('aviso do acerto', () => {
  it('rotula cada motivo', () => {
    expect(rotuloDoMotivo('sem_conta')).toBe('sem cartão/conta');
    expect(rotuloDoMotivo('mes_sem_combinado')).toBe('mês sem combinado');
    expect(rotuloDoMotivo('divisao_invalida')).toBe('divisão inválida');
  });

  it('só o rateio que não soma 100% continua dentro da conta', () => {
    expect(ficaForaDaConta('sem_conta')).toBe(true);
    expect(ficaForaDaConta('mes_sem_combinado')).toBe(true);
    expect(ficaForaDaConta('divisao_invalida')).toBe(true);
    expect(ficaForaDaConta('rateio_nao_soma_100')).toBe(false);
  });

  it('mostra as 10 primeiras e conta as restantes; aceita ausência da lista (back antigo)', () => {
    const doze = Array.from({ length: 12 }, (_, i) => d(i + 1));
    expect(despesasParaMostrar(doze)).toMatchObject({ restantes: 2 });
    expect(despesasParaMostrar(doze).itens).toHaveLength(10);
    expect(despesasParaMostrar([d(1)])).toEqual({ itens: [d(1)], restantes: 0 });
    expect(despesasParaMostrar(undefined)).toEqual({ itens: [], restantes: 0 });
  });

  it('a dica só aparece quando há despesa fora da conta', () => {
    expect(dicaDoAviso([d(1)])).toMatch(/entra no próximo acerto/);
    expect(dicaDoAviso([d(1, 'rateio_nao_soma_100')])).toBeNull();
    expect(dicaDoAviso(undefined)).toBeNull();
  });
});
