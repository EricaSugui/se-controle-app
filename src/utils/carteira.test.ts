import { describe, expect, it } from '@jest/globals';
import { carteirasDaDespesa, contaAoTrocarForma, contasDoSeletor, ficaNegativa, hojeLocal, textoDaDiferenca } from './carteira';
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

describe('diferença antes de guardar o valor na mão', () => {
  it('diz se falta ou sobra', () => {
    expect(textoDaDiferenca(80, 50, 'BRL')).toMatch(/seriam.*80,00. Faltam.*30,00./);
    expect(textoDaDiferenca(80, 100.5, 'BRL')).toMatch(/Sobram.*20,50./);
  });

  it('não diz nada quando bate ou quando ainda não há saldo', () => {
    expect(textoDaDiferenca(80, 80, 'BRL')).toBeNull();
    expect(textoDaDiferenca(null, 50, 'BRL')).toBeNull();
    expect(textoDaDiferenca(80, null, 'BRL')).toBeNull();
  });
});

describe('aviso antes de salvar', () => {
  const com = (saldo: number | null) => ({ ...minha, saldo_atual: saldo, saldo_base_data: '2026-12-08T03:00:00.000Z' }) as CartaoConta;

  it('avisa quando o gasto deixa a carteira negativa', () => {
    expect(ficaNegativa(com(10), 15.5, '2026-12-08', '2026-12-08')).toBe(-5.5);
    expect(ficaNegativa(com(10), 10, '2026-12-08', '2026-12-08')).toBeNull();
  });

  it('não avisa sem valor na mão nem para gasto que não desconta já', () => {
    expect(ficaNegativa(com(null), 15, '2026-12-08', '2026-12-08')).toBeNull();
    expect(ficaNegativa(com(10), 15, '2026-12-07', '2026-12-08')).toBeNull();
    expect(ficaNegativa(com(10), 15, '2026-12-09', '2026-12-08')).toBeNull();
  });
});
