import { describe, expect, it } from '@jest/globals';
import { cabeFaturaPaga, detalheDaCandidata, faturasDoPar, rotuloDaFatura, textoDaOutraPonta, textoDaSituacaoDaFatura } from './pagamentoDeFatura';
import { textoSugestao } from './importacaoExtrato';

const UNICLASS = { fatura_id: 7, cartao_nome: 'Itaú Uniclass', mes_referencia: 'NOV-26', data_vencimento: '2026-11-01' };

describe('pagamento de fatura', () => {
  it('rótulo da fatura: cartão e vencimento', () => {
    expect(rotuloDaFatura(UNICLASS)).toBe('Itaú Uniclass, vence 01/11/2026');
  });

  it('situação em texto', () => {
    expect(textoDaSituacaoDaFatura({ situacao: 'aberta', falta: 1000 })).toBe('Em aberto');
    expect(textoDaSituacaoDaFatura({ situacao: 'paga_em_parte', falta: 1100 })).toMatch(/^Paga em parte: faltam R\$\s1\.100,00$/);
    expect(textoDaSituacaoDaFatura({ situacao: 'paga', falta: 0 })).toBe('Paga');
    expect(textoDaSituacaoDaFatura({ situacao: 'parcelada', falta: 0 })).toBe('Parcelada');
    expect(textoDaSituacaoDaFatura({ situacao: 'paga_a_mais', falta: 0, sobra: 500 })).toMatch(/^Paga a mais: sobram R\$\s500,00$/);
  });

  it('detalhe da candidata traz as pistas', () => {
    const texto = detalheDaCandidata({ ...UNICLASS, cartao_conta_id: 2, total: 2000, falta: 1100, situacao: 'paga_em_parte', pelo_nome: true, valor_igual: true });
    expect(texto).toMatch(/^Total R\$\s2\.000,00 · Paga em parte: faltam R\$\s1\.100,00 · o cartão aparece no extrato · o valor é o que falta$/);
  });

  it('só saída de conta, não de cartão', () => {
    expect(cabeFaturaPaga({ valor: -10 }, 'debito')).toBe(true);
    expect(cabeFaturaPaga({ valor: -10 }, 'credito')).toBe(false);
    expect(cabeFaturaPaga({ valor: 10 }, 'debito')).toBe(false);
  });

  it('a sugestão diz qual fatura', () => {
    expect(textoSugestao({ origem: 'fatura', decisao: 'sem_lancamento', motivo: 'fatura', nota: null, fatura_id: 7, fatura: UNICLASS })).toBe(
      'Pagamento de fatura do cartão: Itaú Uniclass, vence 01/11/2026'
    );
    expect(textoSugestao({ origem: 'memoria', decisao: 'sem_lancamento', motivo: 'fatura', nota: null, fatura_id: 7, fatura: UNICLASS })).toBe(
      'Como da última vez: pagamento de fatura do cartão: Itaú Uniclass, vence 01/11/2026'
    );
  });
});

describe('par com o cartão', () => {
  const par = { movimento_id: 9, conta_id: 3, conta_nome: 'Itaú PDA', no_cartao: true, data: '2026-11-06', valor: 1000, descricao: 'PAGAMENTO EFETUADO', ja_marcada: false, fatura_paga_id: null, dias_de_diferenca: 0, unico: true };

  it('texto da outra ponta', () => {
    expect(textoDaOutraPonta(par)).toBe('crédito no cartão Itaú PDA em 06/11/2026');
    expect(textoDaOutraPonta({ ...par, no_cartao: false, conta_nome: 'Itaú CC' })).toBe('pagamento na conta Itaú CC em 06/11/2026');
  });

  it('com par no cartão, só as faturas dele', () => {
    const lista = [{ fatura_id: 1, cartao_conta_id: 3 }, { fatura_id: 2, cartao_conta_id: 4 }];
    expect(faturasDoPar(lista, par).map((c) => c.fatura_id)).toEqual([1]);
    expect(faturasDoPar(lista, null)).toHaveLength(2);
  });

  it('a sugestão do par diz a outra ponta e a fatura', () => {
    expect(
      textoSugestao({ origem: 'candidato', decisao: 'sem_lancamento', motivo: 'fatura', nota: null, par_movimento_id: 9, fatura_id: 7, fatura: UNICLASS }, {}, false, [], [par])
    ).toBe('Pagamento de fatura do cartão, junto com o crédito no cartão Itaú PDA em 06/11/2026 (Itaú Uniclass, vence 01/11/2026)');
  });
});
