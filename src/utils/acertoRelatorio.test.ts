import { resumoNaLista, situacaoDoSaldo, textoDaMudanca, textoDoResumo, tituloDoPeriodo } from './acertoRelatorio';
import { describe, expect, it } from '@jest/globals';
import { criarChaveIdempotencia } from './acertoRelatorio';

describe('acertoRelatorio', () => {
  it('cria uma chave não vazia com prefixo de acerto', () => {
    expect(criarChaveIdempotencia()).toMatch(/^acerto-[a-z0-9-]+$/);
  });

  it('cria chaves diferentes para confirmações distintas', () => {
    expect(criarChaveIdempotencia()).not.toBe(criarChaveIdempotencia());
  });
});

describe('período do acerto', () => {
  const dinheiro = (v: number) => v.toFixed(2);
  const base = { id: 2, casa_id: 1, confirmado_em: '2026-12-05T12:00:00Z', moeda: 'BRL', precisao_moeda: 2, nome_casa: 'Casa', total: 330, nome_arquivo_base: 'a' };

  it('na lista vale o que entrou no acerto; backend antigo mostra o acumulado', () => {
    expect(resumoNaLista({ ...base, total_periodo: 130, anterior_em: '2026-11-03T12:00:00Z' })).toEqual({ valor: 130, legenda: 'Despesas desde 03/11/2026' });
    expect(resumoNaLista({ ...base, total_periodo: 330, anterior_em: null }).legenda).toBe('Despesas desde o começo');
    expect(resumoNaLista(base)).toEqual({ valor: 330, legenda: 'Total acumulado' });
  });

  it('textos do detalhe', () => {
    expect(textoDoResumo({ pessoa_id: 1, nome: 'Ana', saldo_anterior: 105, desembolsado: 230, devido: 115, pagamentos: -105, saldo: 115 }, dinheiro))
      .toBe('Antes: a receber 105.00 · Pagou 230.00 · Parte nas despesas 115.00 · Recebeu em acerto 105.00');
    expect(tituloDoPeriodo({ anterior: null })).toContain('Primeiro acerto');
    expect(situacaoDoSaldo(-5, dinheiro)).toBe('A pagar 5.00');
    expect(situacaoDoSaldo(0.001, dinheiro)).toBe('Acertado');
    expect(textoDaMudanca({ descricao: 'x', data: '2026-08-01', nome_pessoa: 'Ana', valor_anterior: 40, valor: null }, dinheiro)).toBe('Era 40.00, foi excluída');
  });
});

import { detalheDaDespesa } from './acertoRelatorio';

describe('legenda da despesa no relatório', () => {
  const real = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;
  const base = { data: '2026-07-05', nome_pessoa: 'Caio' };

  it('acerto antigo (sem pagou nem partes): data e quem lançou, como sempre', () => {
    expect(detalheDaDespesa(base, real)).toBe('05/07/2026 · Caio');
    expect(detalheDaDespesa({ ...base, partes: [] }, real)).toBe('05/07/2026 · Caio');
  });

  it('acerto novo: lançada por, pagou e a parte de cada um', () => {
    const partes = [
      { pessoa_id: 1, nome: 'Ana', percentual: 33.34, valor: 33.34 },
      { pessoa_id: 2, nome: 'Bia', percentual: 66.66, valor: 66.67 },
    ];
    expect(detalheDaDespesa({ ...base, pagou_nome: 'Ana', partes }, real)).toBe(
      '05/07/2026 · Lançada por Caio · Pagou Ana\nParte de cada um: Ana 33,34% (R$ 33,34) · Bia 66,66% (R$ 66,67)'
    );
  });

  it('só com quem pagou (sem partes)', () => {
    expect(detalheDaDespesa({ ...base, pagou_nome: 'Ana' }, real)).toBe('05/07/2026 · Lançada por Caio · Pagou Ana');
  });
});
