import { describe, expect, it } from '@jest/globals';
import {
  base64DoDataUrl,
  efeitosDaExclusao,
  escolhaParaExcluir,
  marcadosDeInicio,
  textoDaExclusao,
  formaPagamentoDoMovimento,
  sugestaoParaFormulario,
  decisaoDeCompra,
  moedaDaLinha,
  textoParcela,
  perguntaDoMovimento,
  preValoresDespesa,
  preValoresReceita,
  proximoPendente,
  resumoDoLote,
  lotesVisiveis,
  textoDoResultado,
  textoSugestao,
  decisaoDoCandidato,
  resumoCurtoDaDecisao,
  rotuloDoCandidato,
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

describe('formaPagamentoDoMovimento', () => {
  const formas = [
    { id: 1, nome: 'Boleto', ativo: true },
    { id: 2, nome: 'Crédito', ativo: true },
    { id: 3, nome: 'Débito', ativo: true },
    { id: 4, nome: 'Dinheiro', ativo: true },
    { id: 5, nome: 'PIX', ativo: true },
  ];
  const linha = (acao: string | null, tipo_banco: string | null, descricao: string) => ({ acao, tipo_banco, descricao });

  it('PIX pelo tipo do lançamento, pela categoria do banco ou pela descrição', () => {
    expect(formaPagamentoDoMovimento(linha('Pagamento de Pix QR Code', 'PIX', 'PIX QRS PADARIA'), formas)).toBe(5);
    expect(formaPagamentoDoMovimento(linha('Pix enviado', 'Transferência', 'Pix enviado Fulana'), formas)).toBe(5);
    expect(formaPagamentoDoMovimento(linha(null, 'DEBIT', 'PIX TRANSF FULANA 11 08'), formas)).toBe(5);
    expect(formaPagamentoDoMovimento(linha('Transferência enviada pelo Pix', null, 'Transferência enviada pelo Pix - X'), formas)).toBe(5);
  });

  it('Boleto quando o banco fala em boleto', () => {
    expect(formaPagamentoDoMovimento(linha('Pagamento de boleto', 'BOLETO', 'PAG BOLETO EMPRESA'), formas)).toBe(1);
  });

  it('Débito no resto do que sai da conta', () => {
    expect(formaPagamentoDoMovimento(linha('Compra débito', 'COMPRA_NACIONAL', 'CAFE ESQUINA'), formas)).toBe(3);
    expect(formaPagamentoDoMovimento(linha('IOF limite da conta', 'Impostos e Tributos', 'IOF'), formas)).toBe(3);
  });

  it('não confunde PIX dentro de outra palavra', () => {
    expect(formaPagamentoDoMovimento(linha(null, null, 'PIXEL LOJA'), formas)).toBe(3);
  });

  it('na fatura do cartão de crédito, Crédito', () => {
    expect(formaPagamentoDoMovimento(linha(null, 'Físico', 'PADARIA SOL'), formas, 'credito')).toBe(2);
    expect(formaPagamentoDoMovimento(linha(null, 'Virtual', 'PIX*LOJA'), formas, 'credito')).toBe(2);
    expect(preValoresDespesa(mov(), 3, null, formas, 'credito').formaPagamentoId).toBe(2);
  });

  it('null quando o catálogo não tem a forma', () => {
    expect(formaPagamentoDoMovimento(linha('Pix enviado', null, 'X'), [{ id: 3, nome: 'Débito' }])).toBeNull();
  });

  it('entra no pré-preenchimento, mas a memória vale mais', () => {
    expect(preValoresDespesa(mov(), 3, null, formas).formaPagamentoId).toBe(5);
    const memoria = { origem: 'memoria' as const, decisao: 'compra' as const, preenchimento: { forma_pagamento_id: 3 } };
    expect(preValoresDespesa(mov(), 3, memoria, formas).formaPagamentoId).toBe(3);
  });
});

describe('sugestaoParaFormulario', () => {
  const juros = { origem: 'juros' as const, decisao: 'compra' as const, preenchimento: { categoria_id: 8 } };
  const fatura = { origem: 'fatura' as const, decisao: 'sem_lancamento' as const, motivo: 'fatura' as const, nota: null };

  it('usa a sugestão de despesa numa saída (ex.: IOF em Impostos e taxas)', () => {
    expect(sugestaoParaFormulario(mov({ sugestoes: [juros] }))).toBe(juros);
    expect(preValoresDespesa(mov(), 3, sugestaoParaFormulario(mov({ sugestoes: [juros] }))).categoriaId).toBe(8);
  });

  it('ignora sugestão que não preenche formulário', () => {
    expect(sugestaoParaFormulario(mov({ sugestoes: [fatura] }))).toBeNull();
  });

  it('com várias memórias, a primeira (mais recente)', () => {
    const a = { origem: 'memoria' as const, decisao: 'compra' as const, preenchimento: { categoria_id: 1 } };
    const b = { origem: 'memoria' as const, decisao: 'compra' as const, preenchimento: { categoria_id: 2 } };
    expect(sugestaoParaFormulario(mov({ sugestoes: [a, b] }))).toBe(a);
  });

  it('numa entrada, só sugestão de receita', () => {
    const receita = { origem: 'memoria' as const, decisao: 'receita' as const, preenchimento: { origem_id: 1 } };
    expect(sugestaoParaFormulario(mov({ valor: 10, sugestoes: [juros, receita] }))).toBe(receita);
  });
});

describe('fatura parcelada', () => {
  const parcela = mov({ parcela_numero: 6, parcela_total: 12, data_original: null, data_lancamento: '2026-03-26', valor: -10.05 });

  it('a despesa nasce com todas as parcelas, na data da compra original', () => {
    expect(preValoresDespesa(parcela, 9)).toMatchObject({ totalParcelas: '12', valorParcela: 10.05, data: '2026-03-26', cartaoContaId: 9 });
    expect(preValoresDespesa(mov(), 9).totalParcelas).toBeUndefined();
  });

  it('o vínculo vai para a parcela da linha', () => {
    expect(decisaoDeCompra(77, parcela)).toEqual({ compra_id: 77, parcela: 6 });
    expect(decisaoDeCompra(77, parcela, 7)).toEqual({ compra_id: 77, parcela: 7 });
    expect(decisaoDeCompra(77, mov())).toEqual({ compra_id: 77 });
  });

  it('textos', () => {
    expect(textoParcela(parcela)).toBe('Parcela 6 de 12');
    expect(textoParcela(mov())).toBeNull();
    expect(textoSugestao({ origem: 'candidato', decisao: 'vinculo', tipo: 'compra', id: 1, parcela: 6 })).toBe(
      'Parece a parcela 6 de uma compra que você já lançou'
    );
    expect(textoSugestao({ origem: 'estorno', decisao: 'sem_lancamento', motivo: 'estorno', nota: null })).toBe('Estorno ou reembolso');
  });
});

describe('linha em outra moeda (P2b)', () => {
  const emDolar = mov({ moeda_original: 'USD', valor_original: 20, valor: -112.8, contraparte: null, descricao: 'Railwayrailway.comus' });

  it('a despesa nasce com o dólar e a conversão confirmada pela fatura', () => {
    expect(preValoresDespesa(emDolar, 3, null, [], 'credito')).toMatchObject({
      valorParcela: 112.8, moedaOriginal: 'USD', valorOriginal: 20, conversao: 'confirmada', conversaoFonte: 'fatura',
    });
    expect(moedaDaLinha(emDolar, 'debito').conversaoFonte).toBe('extrato');
  });

  it('moeda fora da lista ou parcelada: sem moeda original', () => {
    expect(moedaDaLinha(mov({ moeda_original: 'CAD', valor_original: 10 }), 'credito')).toEqual({});
    expect(moedaDaLinha(mov({ moeda_original: 'USD', valor_original: 20, parcela_total: 3 }), 'credito')).toEqual({});
    expect(moedaDaLinha(mov(), 'credito')).toEqual({});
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
      'Despesa em Impostos e taxas (juros, tarifa ou imposto)'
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

describe('lotesVisiveis', () => {
  const l = (id: number, total_novas: number, fatura_vencimento: string | null = null) => ({ id, total_novas, fatura_vencimento, cartao_conta_id: 3 });
  const ids = (lotes: ReturnType<typeof l>[]) => lotesVisiveis(lotes).map((x) => x.id);

  it('reenvio sem nada novo não aparece', () => {
    expect(ids([l(3, 0), l(2, 5), l(1, 0)])).toEqual([2]);
    expect(ids([l(2, 0, '2026-12-06'), l(1, 7, '2026-12-06')])).toEqual([1]);
  });

  it('se for o único registro de uma fatura, aparece uma vez', () => {
    expect(ids([l(3, 0, '2026-12-06'), l(2, 0, '2026-12-06'), l(1, 7, '2026-11-06')])).toEqual([3, 1]);
  });
});

describe('textoDoResultado', () => {
  const r = (total_novas: number, total_lidas: number, total_ja_resolvidas: number) => textoDoResultado({ total_novas, total_lidas, total_ja_resolvidas });

  it('com linhas novas', () => {
    expect(r(10, 51, 0)).toEqual({ titulo: 'Extrato importado', botao: 'Revisar movimentos' });
  });

  it('nada novo, com pendências no arquivo', () => {
    expect(r(0, 41, 40)).toEqual({ titulo: 'Nada novo neste arquivo', botao: 'Revisar 1 pendente' });
    expect(r(0, 41, 0).botao).toBe('Revisar 41 pendentes');
  });

  it('nada novo e tudo resolvido', () => {
    expect(r(0, 41, 41).botao).toBe('Ver movimentos');
  });
});

describe('estorno na revisão', () => {
  const linha = { parcela_numero: null };

  it('o candidato decide pelo tipo: numa entrada, estorno registrado vai como compra', () => {
    expect(decisaoDoCandidato({ tipo: 'compra', id: 5 }, linha)).toEqual({ compra_id: 5 });
    expect(decisaoDoCandidato({ tipo: 'receita', id: 5 }, linha)).toEqual({ receita_id: 5 });
    expect(decisaoDoCandidato({ tipo: 'compra', id: 5, parcela: 2 }, linha)).toEqual({ compra_id: 5, parcela: 2 });
  });

  it('nomeia o que o candidato e a sugestão são', () => {
    expect(rotuloDoCandidato({ tipo: 'compra', valor: -40 }, false)).toBe('Estorno');
    expect(rotuloDoCandidato({ tipo: 'compra', valor: 40 }, true)).toBe('Despesa');
    expect(rotuloDoCandidato({ tipo: 'receita', valor: 40 }, false)).toBe('Receita');
    expect(textoSugestao({ origem: 'candidato', decisao: 'vinculo', tipo: 'compra', id: 1 }, {}, true)).toBe(
      'Parece um estorno que você já registrou'
    );
  });

  it('linha resolvida com estorno diz que é estorno', () => {
    const registro = { descricao: 'Estorno: Loja', data: '2026-09-10', valor: -40, categoria_nome: 'Casa', estorno_de_id: 3 };
    expect(resumoCurtoDaDecisao({ tipo: 'compra', compra_id: 9, decidido_em: '', registro })).toBe('Estorno · Casa');
  });
});

describe('excluir uma importação', () => {
  const l = (tipo: 'compra' | 'receita', id: number, sugerida: boolean, pode_excluir = true) => ({ tipo, id, sugerida, pode_excluir });
  const lancamentos = [l('compra', 1, true), l('compra', 2, false), l('receita', 3, true), l('compra', 4, true, false)];

  it('marca de início só os sugeridos que podem sair', () => {
    expect([...marcadosDeInicio(lancamentos)]).toEqual(['compra:1', 'receita:3']);
  });

  it('manda só os marcados que podem sair, separados por tipo', () => {
    const marcados = new Set(['compra:1', 'compra:2', 'compra:4']);
    expect(escolhaParaExcluir(lancamentos, marcados)).toEqual({ compras: [1, 2], receitas: [] });
  });

  it('descreve o que acontece', () => {
    const base = { linhas_que_saem: 12, linhas_que_ficam: 0, transferencias: 0, pagamentos_de_acerto: 0, dividas: 0, lancamentos: [] };
    expect(efeitosDaExclusao(base)).toEqual(['12 linhas do arquivo saem da conta.']);
    expect(efeitosDaExclusao({ ...base, linhas_que_saem: 0, linhas_que_ficam: 1, transferencias: 1, lancamentos: [{}] })).toEqual([
      'Nenhuma linha sai da conta.',
      '1 linha fica, porque também veio em outra importação desta conta.',
      '1 transferência entre contas é desfeita: a linha da outra conta volta a ficar para revisar.',
      'Despesas e receitas ligadas: as marcadas são excluídas junto; as desmarcadas ficam, só soltas do extrato.',
    ]);
  });

  it('resume o que foi excluído', () => {
    const r = { linhas_excluidas: 12, linhas_mantidas: 0, transferencias_desfeitas: 0, compras_excluidas: 3, compras_estornadas: 0, receitas_excluidas: 1 };
    expect(textoDaExclusao(r)).toBe('Importação excluída: 12 linhas saíram, 3 despesas e 1 receita excluídas.');
    expect(textoDaExclusao({ ...r, linhas_excluidas: 1, compras_excluidas: 0, receitas_excluidas: 0, compras_estornadas: 1, transferencias_desfeitas: 1 }))
      .toBe('Importação excluída: 1 linha saiu, 1 despesa virou estorno (já estava num acerto), 1 transferência desfeita.');
  });
});
