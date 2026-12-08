import { describe, expect, it } from '@jest/globals';
import { carteirasDaDespesa, contaAoTrocarForma, contasDoSeletor, hojeLocal } from './carteira';
import type { CartaoConta, FormaPagamento } from '@/src/types';

const conta = (id: number, tipo: CartaoConta['tipo'], papel: CartaoConta['papel'] = 'titular', titular = 1) =>
  ({ id, tipo, papel, titular_id: titular }) as CartaoConta;
const banco = conta(1, 'debito');
const minha = conta(2, 'dinheiro');
const daBia = conta(3, 'dinheiro', 'gestor', 7);
const contas = [banco, minha, daBia];
const dinheiro = { usa_carteira: true } as FormaPagamento;
const pix = { usa_carteira: false } as FormaPagamento;

describe('carteira na despesa', () => {
  it('o seletor de conta não lista a carteira dos outros', () => {
    expect(contasDoSeletor(contas)).toEqual([banco, minha]);
  });

  it('"dinheiro de quem" só oferece quem autorizou e é da casa', () => {
    expect(carteirasDaDespesa(contas, [1, 7])).toEqual({ minha, deOutros: [daBia] });
    expect(carteirasDaDespesa(contas, [1]).deOutros).toEqual([]);
  });

  it('trocar para dinheiro solta a conta do banco e mantém a carteira', () => {
    expect(contaAoTrocarForma(banco.id, dinheiro, contas)).toBeNull();
    expect(contaAoTrocarForma(daBia.id, dinheiro, contas)).toBe(daBia.id);
  });

  it('trocar para outra forma solta a carteira e mantém a conta', () => {
    expect(contaAoTrocarForma(minha.id, pix, contas)).toBeNull();
    expect(contaAoTrocarForma(banco.id, pix, contas)).toBe(banco.id);
    expect(contaAoTrocarForma(minha.id, undefined, contas)).toBeNull();
  });

  it('hoje no formato da API', () => {
    expect(hojeLocal(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
