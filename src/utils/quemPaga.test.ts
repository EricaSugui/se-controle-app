import { describe, expect, it } from '@jest/globals';
import { PADRAO_DA_CASA, pagadoresParaApi, quemPagaDaCompra, somaDosPercentuais } from './quemPaga';

const membros = [1, 2, 3];

describe('quem paga a despesa', () => {
  it('padrão da casa vai como null', () => {
    expect(quemPagaDaCompra([])).toEqual(PADRAO_DA_CASA);
    expect(pagadoresParaApi(PADRAO_DA_CASA, membros)).toBeNull();
  });

  it('uma pessoa paga tudo; sem escolher, ou fora da casa, não salva', () => {
    const quem = quemPagaDaCompra([{ pessoa_id: 3, percentual: 100 }]);
    expect(pagadoresParaApi(quem, membros)).toEqual([{ pessoa_id: 3, percentual: 100 }]);
    expect(pagadoresParaApi({ ...quem, pessoaId: null }, membros)).toBeUndefined();
    expect(pagadoresParaApi(quem, [1, 2])).toBeUndefined();
  });

  it('divisão precisa somar 100 e ignora quem ficou em branco', () => {
    const quem = quemPagaDaCompra([{ pessoa_id: 1, percentual: 37.5 }, { pessoa_id: 3, percentual: 62.5 }]);
    expect(somaDosPercentuais(quem, membros)).toBe(100);
    expect(pagadoresParaApi(quem, membros)).toEqual([{ pessoa_id: 1, percentual: 37.5 }, { pessoa_id: 3, percentual: 62.5 }]);
    expect(pagadoresParaApi({ ...quem, percentuais: { 1: '50' } }, membros)).toBeUndefined();
  });
});
