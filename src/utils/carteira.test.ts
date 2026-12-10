import { describe, expect, it } from '@jest/globals';
import { antesDoValorNaMao, carteirasDaDespesa, contaAoTrocarForma, contasDaForma, contasDoSeletor, formaAceitaConta, contasParaSaque, ficaNegativa, hojeLocal, lancamentoDoSaque, rotuloDoSaque, textoDaDiferenca, textoDoAjuste, formaDaConta } from './carteira';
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

  describe('a forma escolhe as contas', () => {
    const cartao = conta(9, 'credito');
    const aplicacao = conta(10, 'aplicacao');
    const todas = [banco, minha, cartao, aplicacao];
    const forma = (nome: string, extra: Partial<FormaPagamento> = {}) => ({ id: 0, nome, ...extra }) as FormaPagamento;
    const credito = forma('Crédito');
    const boleto = forma('Boleto', { aceita_carteira: true });

    it('crédito mostra os cartões; PIX e débito, as contas correntes; boleto, também a carteira', () => {
      expect(contasDaForma(credito, todas)).toEqual([cartao]);
      expect(contasDaForma(forma('PIX'), todas)).toEqual([banco]);
      expect(contasDaForma(forma('Débito'), todas)).toEqual([banco]);
      expect(contasDaForma(boleto, todas)).toEqual([banco, minha]);
      // back antigo, sem aceita_carteira: o boleto não oferece a carteira
      expect(contasDaForma(forma('Boleto'), todas)).toEqual([banco]);
      expect(contasDaForma(dinheiro, todas)).toEqual([minha]);
      expect(contasDaForma(undefined, todas)).toEqual([banco, cartao, aplicacao]);
      expect(contasDaForma(forma('Vale-refeição'), todas)).toEqual([banco, cartao, aplicacao]);
    });

    it('trocar a forma mantém a conta que combina, escolhe a única e solta a que não combina', () => {
      expect(contaAoTrocarForma(banco.id, credito, todas)).toBe(cartao.id);
      expect(contaAoTrocarForma(null, credito, [banco, cartao, conta(11, 'credito')])).toBeNull();
      expect(contaAoTrocarForma(minha.id, boleto, todas)).toBe(minha.id);
      expect(contaAoTrocarForma(null, boleto, todas)).toBeNull();
      expect(contaAoTrocarForma(cartao.id, dinheiro, todas)).toBeNull();
    });

    it('a forma aceita a conta escolhida?', () => {
      expect(formaAceitaConta(credito, cartao)).toBe(true);
      expect(formaAceitaConta(credito, banco)).toBe(false);
      expect(formaAceitaConta(boleto, minha)).toBe(true);
      expect(formaAceitaConta(credito, undefined)).toBe(true);
    });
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

describe('saque e depósito', () => {
  const ativa = (id: number, tipo: CartaoConta['tipo'], papel: CartaoConta['papel'] = 'titular', moeda: CartaoConta['moeda'] = 'BRL') =>
    ({ ...conta(id, tipo, papel), ativo: true, moeda }) as CartaoConta;

  it('só oferece conta do banco que a pessoa cadastrou ou gerencia, na moeda', () => {
    const lista = [
      ativa(1, 'debito'), ativa(2, 'aplicacao', 'gestor'), ativa(3, 'credito'), ativa(4, 'dinheiro'),
      ativa(5, 'debito', null), ativa(6, 'debito', 'titular', 'USD'),
    ];
    expect(contasParaSaque(lista, 'BRL').map((c) => c.id)).toEqual([1, 2]);
  });

  it('saque sai do banco; depósito sai da carteira', () => {
    expect(lancamentoDoSaque('saque', 9, 1, 50, '2026-12-08')).toMatchObject({ conta_origem_id: 1, conta_destino_id: 9 });
    expect(lancamentoDoSaque('deposito', 9, 1, 50, '2026-12-08')).toMatchObject({ conta_origem_id: 9, conta_destino_id: 1 });
    expect(rotuloDoSaque({ tipo: 'saque', conta_nome: null })).toBe('Saque de outra conta');
  });
});

describe('data anterior ao valor na mão', () => {
  it('só quando há valor na mão e a data vem antes dele', () => {
    const desde = { saldo_base_data: '2026-12-08T03:00:00.000Z' };
    expect(antesDoValorNaMao(desde, '2026-12-07')).toBe(true);
    expect(antesDoValorNaMao(desde, '2026-12-08')).toBe(false);
    expect(antesDoValorNaMao({ saldo_base_data: null }, '2026-12-07')).toBe(false);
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

describe('forma de pagamento que combina com a conta', () => {
  const formas = [
    { id: 1, nome: 'PIX' },
    { id: 2, nome: 'Crédito' },
    { id: 3, nome: 'Débito' },
    { id: 4, nome: 'Dinheiro', usa_carteira: true },
  ];
  it('cartão de crédito, débito e carteira', () => {
    expect(formaDaConta({ tipo: 'credito' }, formas)?.id).toBe(2);
    expect(formaDaConta({ tipo: 'debito' }, formas)?.id).toBe(3);
    expect(formaDaConta({ tipo: 'dinheiro' }, formas)?.id).toBe(4);
  });
  it('sem conta ou sem forma correspondente, nenhuma', () => {
    expect(formaDaConta(undefined, formas)).toBeUndefined();
    expect(formaDaConta({ tipo: 'aplicacao' }, formas)).toBeUndefined();
  });
});

describe('histórico do valor na mão', () => {
  it('diz o primeiro valor, o que batia e o que faltou ou sobrou', () => {
    expect(textoDoAjuste({ valor_novo: 100, esperado: null, diferenca: null }, 'BRL')).toMatch(/^Primeiro valor: R\$\s?100,00$/);
    expect(textoDoAjuste({ valor_novo: 70, esperado: 70, diferenca: 0 }, 'BRL')).toMatch(/batia com o lançado$/);
    expect(textoDoAjuste({ valor_novo: 65, esperado: 70, diferenca: -5 }, 'BRL')).toMatch(/esperado R\$\s?70,00: faltavam R\$\s?5,00\)$/);
    expect(textoDoAjuste({ valor_novo: 72, esperado: 70, diferenca: 2 }, 'BRL')).toMatch(/sobravam R\$\s?2,00\)$/);
  });
});
