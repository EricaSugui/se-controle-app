import { describe, expect, it } from '@jest/globals';
import {
  base64DoDataUrl,
  perguntaDoMovimento,
  preValoresDespesa,
  preValoresReceita,
  proximoPendente,
  resumoDoLote,
  textoSugestao,
  tituloDoMovimento,
} from './importacaoExtrato';
import type { MovimentoRevisao } from '../types';

const mov = (extra: Partial<MovimentoRevisao> = {}): MovimentoRevisao => ({
  id: 1,
  data_lancamento: '2026-08-13',
  hora_lancamento: null,
  data_original: '2026-08-12',
  valor: -42.5,
  descricao: 'PIX QRS PADARIA SOL12/08',
  acao: 'Pagamento de Pix QR Code',
  contraparte: 'PADARIA SOL LTDA',
  tipo_banco: 'PIX',
  status: 'pendente',
  decisao: null,
  sugestoes: [],
  candidatos: [],
  ...extra,
});

describe('proximoPendente', () => {
  const lista = [
    { id: 1, status: 'pendente' as const },
    { id: 2, status: 'resolvido' as const },
    { id: 3, status: 'pendente' as const },
    { id: 4, status: 'pendente' as const },
  ];

  it('vai para a próxima pendente depois da atual', () => {
    expect(proximoPendente(lista, 1)).toBe(3);
    expect(proximoPendente(lista, 3)).toBe(4);
  });

  it('volta ao começo quando não há pendente depois', () => {
    expect(proximoPendente(lista, 4)).toBe(1);
  });

  it('pula a atual mesmo que ela ainda conste como pendente', () => {
    expect(proximoPendente([{ id: 1, status: 'pendente' }], 1)).toBeNull();
  });

  it('sem atual, começa pela primeira pendente', () => {
    expect(proximoPendente(lista, null)).toBe(1);
  });

  it('null quando não sobrou nada', () => {
    expect(proximoPendente([{ id: 2, status: 'resolvido' }], 2)).toBeNull();
  });
});

describe('pergunta e título', () => {
  it('saída e entrada', () => {
    expect(perguntaDoMovimento({ valor: -1 })).toBe('Vamos entender para onde foi.');
    expect(perguntaDoMovimento({ valor: 1 })).toBe('Vamos entender de onde veio.');
  });

  it('favorecido por extenso quando existe', () => {
    expect(tituloDoMovimento(mov())).toBe('PADARIA SOL LTDA');
    expect(tituloDoMovimento(mov({ contraparte: null }))).toBe('PIX QRS PADARIA SOL12/08');
  });
});

describe('preValoresDespesa', () => {
  it('usa valor positivo, a data real do Pix, o favorecido e a conta do extrato', () => {
    expect(preValoresDespesa(mov(), 3)).toEqual({
      valorParcela: 42.5,
      data: '2026-08-12',
      descricao: 'PADARIA SOL LTDA',
      cartaoContaId: 3,
    });
  });

  it('a sugestão da memória completa casa, pessoa, categoria, forma e descrição', () => {
    const v = preValoresDespesa(mov(), 3, {
      origem: 'memoria',
      decisao: 'compra',
      preenchimento: { casa_id: 6, categoria_id: 1, pessoa_id: 7, forma_pagamento_id: null, descricao: 'Padaria' },
    });
    expect(v).toEqual({ valorParcela: 42.5, data: '2026-08-12', descricao: 'Padaria', cartaoContaId: 3, casaId: 6, categoriaId: 1, pessoaId: 7 });
  });

  it('ignora sugestão que não é de despesa', () => {
    const v = preValoresDespesa(mov(), 3, { origem: 'fatura', decisao: 'sem_lancamento', motivo: 'fatura', nota: null });
    expect(v.categoriaId).toBeUndefined();
  });
});

describe('preValoresReceita', () => {
  it('usa a conta do extrato como destino', () => {
    expect(preValoresReceita(mov({ valor: 3000, data_original: null, contraparte: null, descricao: 'PAGTO SALARIO' }), 3)).toEqual({
      valorLiquido: 3000,
      data: '2026-08-13',
      observacao: 'PAGTO SALARIO',
      contaDestino: 3,
    });
  });
});

describe('textoSugestao', () => {
  const nomes = { categoria: (id: number) => (id === 1 ? 'Alimentação' : 'Impostos e taxas'), casa: () => 'Pessoal' };

  it('descreve cada tipo de sugestão', () => {
    expect(textoSugestao({ origem: 'fatura', decisao: 'sem_lancamento', motivo: 'fatura', nota: null })).toBe('Pagamento de fatura do cartão');
    expect(textoSugestao({ origem: 'memoria', decisao: 'sem_lancamento', motivo: 'outro', nota: 'emprestado' })).toBe(
      'Como da última vez: outro motivo (emprestado)'
    );
    expect(textoSugestao({ origem: 'candidato', decisao: 'vinculo', tipo: 'compra', id: 9 })).toBe('Parece uma despesa que você já lançou');
    expect(textoSugestao({ origem: 'memoria', decisao: 'compra', preenchimento: { categoria_id: 1, casa_id: 6 } }, nomes)).toBe(
      'Como da última vez: despesa (Alimentação, Pessoal)'
    );
    expect(textoSugestao({ origem: 'juros', decisao: 'compra', preenchimento: { categoria_id: 8 } }, nomes)).toBe(
      'Despesa em Impostos e taxas (juros ou tarifa do banco)'
    );
  });
});

describe('resumoDoLote', () => {
  it('conta só o que aconteceu', () => {
    expect(resumoDoLote({ total_novas: 19, total_ja_vistas: 19, total_ja_resolvidas: 15, total_saldos: 19, total_ilegiveis: 0 })).toBe(
      '19 novas · 19 já vistas (15 já resolvidas) · 19 linhas de saldo ignoradas'
    );
    expect(resumoDoLote({ total_novas: 1, total_ja_vistas: 0, total_ja_resolvidas: 0, total_saldos: 0, total_ilegiveis: 2 })).toBe(
      '1 nova · 2 que não deu para ler'
    );
  });
});

describe('base64DoDataUrl', () => {
  it('tira o prefixo do FileReader', () => {
    expect(base64DoDataUrl('data:text/plain;base64,QUJD')).toBe('QUJD');
    expect(base64DoDataUrl('data:;base64,QUJD')).toBe('QUJD');
    expect(base64DoDataUrl('QUJD')).toBe('QUJD');
  });
});
