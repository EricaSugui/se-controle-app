import { describe, expect, it } from '@jest/globals';
import {
  aplicarCandidatos,
  quantosCandidatos,
  bytesDoBase64,
  dadosDaNota,
  caminhoDaExportacao,
  dadosParaApi,
  deslocarCompetencia,
  detalheDoComprovante,
  erroDoDocumento,
  erroDoPeriodo,
  formatarDocumento,
  linhasDaSugestao,
  periodosRapidos,
  preValoresDeNota,
  tamanhoCabe,
  temDadosDaNota,
  textoDaCandidata,
  textoTamanho,
  tituloDoComprovante,
} from './comprovantes';
import type { Comprovante } from '../types';

const nbsp = (t: string) => t.replace(/ /g, ' ');

const base: Comprovante = {
  id: 1, casa_id: 1, enviado_por_id: 2, compra_id: null, nome_original: 'nota-padaria.jpg', tipo_conteudo: 'image/jpeg',
  tamanho_bytes: 850 * 1024, sha256: 'a'.repeat(64), ativo: true, created_at: '2026-11-25T10:00:00Z', visibilidade: 'privado', privado_de_outro: false, sou_dono: true, pode_editar: true,
};

describe('comprovantes', () => {
  it('título: estabelecimento, senão nome do arquivo, senão um genérico', () => {
    expect(tituloDoComprovante({ ...base, estabelecimento: 'Padaria Sol' })).toBe('Padaria Sol');
    expect(tituloDoComprovante(base)).toBe('nota-padaria.jpg');
    expect(tituloDoComprovante({ ...base, nome_original: null })).toBe('Foto do comprovante');
    expect(tituloDoComprovante({ ...base, nome_original: null, tipo_conteudo: 'application/pdf' })).toBe('Comprovante em PDF');
  });

  it('tamanho legível e o limite de 10 MB', () => {
    expect(textoTamanho(850 * 1024)).toBe('850 KB');
    expect(textoTamanho(10)).toBe('1 KB');
    expect(nbsp(textoTamanho(2.4 * 1024 * 1024))).toBe('2,4 MB');
    expect(tamanhoCabe(10 * 1024 * 1024)).toBe(true);
    expect(tamanhoCabe(10 * 1024 * 1024 + 1)).toBe(false);
  });

  it('detalhe da lista: só o que existe', () => {
    expect(detalheDoComprovante({ data_documento: null, valor: null, moeda: null, tamanho_bytes: 2048 })).toBe('2 KB');
    expect(nbsp(detalheDoComprovante({ data_documento: '2026-11-25', valor: 45.9, moeda: 'BRL', tamanho_bytes: 2048 }))).toBe('25/11/2026 · R$ 45,90 · 2 KB');
    expect(nbsp(detalheDoComprovante({ data_documento: null, valor: 20, moeda: 'USD', tamanho_bytes: 2048 }))).toBe('US$ 20,00 · 2 KB');
  });

  it('CPF e CNPJ com pontuação', () => {
    expect(formatarDocumento('12345678901')).toBe('123.456.789-01');
    expect(formatarDocumento('12345678000190')).toBe('12.345.678/0001-90');
    expect(formatarDocumento(null)).toBe('');
  });

  it('linhas da sugestão: só as preenchidas', () => {
    expect(linhasDaSugestao(base)).toEqual([]);
    const linhas = linhasDaSugestao({ ...base, estabelecimento: 'Padaria Sol', documento_emitente: '12345678000190', observacao: 'pão' });
    expect(linhas.map((l) => l.rotulo)).toEqual(['Estabelecimento', 'CPF/CNPJ do emitente', 'Observação']);
  });

  it('tamanho do base64 sem decodificar', () => {
    expect(bytesDoBase64(Buffer.from('abcdef').toString('base64'))).toBe(6);
    expect(bytesDoBase64(Buffer.from('abcde').toString('base64'))).toBe(5);
    expect(bytesDoBase64(Buffer.from('abcd').toString('base64'))).toBe(4);
  });
});

describe('deslocarCompetencia', () => {
  it('anda para trás e para a frente, virando o ano', () => {
    expect(deslocarCompetencia('NOV-26', -1)).toBe('OUT-26');
    expect(deslocarCompetencia('JAN-27', -1)).toBe('DEZ-26');
    expect(deslocarCompetencia('DEZ-26', 1)).toBe('JAN-27');
    expect(deslocarCompetencia('MAR-26', -14)).toBe('JAN-25');
    expect(deslocarCompetencia('lixo', 1)).toBe('lixo');
  });
});

describe('dados da nota (formulário)', () => {
  it('parte do que está guardado, com o documento pontuado', () => {
    expect(dadosDaNota(base)).toEqual({ estabelecimento: '', documento: '', dataDocumento: '', valor: null, moeda: 'BRL', observacao: '' });
    const d = dadosDaNota({ ...base, estabelecimento: 'Padaria', documento_emitente: '12345678000190', data_documento: '2026-11-25', valor: 45.9, moeda: 'USD', observacao: 'pão' });
    expect(d).toMatchObject({ documento: '12.345.678/0001-90', dataDocumento: '2026-11-25', valor: 45.9, moeda: 'USD' });
  });

  it('documento: vazio, CPF ou CNPJ passam; o resto, não', () => {
    expect(erroDoDocumento('')).toBeNull();
    expect(erroDoDocumento('123.456.789-01')).toBeNull();
    expect(erroDoDocumento('12.345.678/0001-90')).toBeNull();
    expect(erroDoDocumento('1234')).toMatch(/CPF/);
  });

  it('corpo do PUT: tudo explícito, vazio limpa, moeda só com valor', () => {
    const vazio = { estabelecimento: '', documento: '', dataDocumento: '', valor: null, moeda: 'USD' as const, observacao: '  ' };
    expect(dadosParaApi(vazio)).toEqual({ estabelecimento: null, documento_emitente: null, data_documento: null, valor: null, moeda: null, observacao: null });
    expect(dadosParaApi({ ...vazio, estabelecimento: ' Padaria ', documento: '12.345.678/0001-90', valor: 20, dataDocumento: '2026-11-25' })).toEqual({
      estabelecimento: 'Padaria', documento_emitente: '12345678000190', data_documento: '2026-11-25', valor: 20, moeda: 'USD', observacao: null,
    });
  });

  it('sabe se a nota já tem algum dado', () => {
    expect(temDadosDaNota(base)).toBe(false);
    expect(temDadosDaNota({ ...base, valor: 10 })).toBe(true);
  });
});

describe('preValoresDeNota (C2)', () => {
  it('nota em reais: abre com o valor, a data e o estabelecimento, à vista', () => {
    expect(preValoresDeNota({ data: '2026-11-25', descricao: 'Padaria Sol', valor_parcela: 45.9 }, 7, '2026-11-30')).toEqual({
      valorParcela: 45.9, data: '2026-11-25', descricao: 'Padaria Sol', casaId: 7, totalParcelas: '1',
    });
  });

  it('sem data vale hoje; sem estabelecimento, descrição vazia', () => {
    expect(preValoresDeNota({ data: null, descricao: null, valor_parcela: 10 }, 7, '2026-11-30')).toMatchObject({ data: '2026-11-30', descricao: '' });
  });

  it('nota em dólar: moeda e valor original, conversão estimada e o valor em reais fica para a cotação', () => {
    expect(preValoresDeNota({ data: '2026-11-25', descricao: 'Anthropic', moeda_original: 'USD', valor_original: 20 }, 7, '2026-11-30')).toEqual({
      valorParcela: null, data: '2026-11-25', descricao: 'Anthropic', casaId: 7, totalParcelas: '1',
      moedaOriginal: 'USD', valorOriginal: 20, conversao: 'estimada', conversaoFonte: null,
    });
  });
});

describe('textoDaCandidata (C2)', () => {
  const candidata = { id: 1, data: '2026-11-24', descricao: 'Padaria Sol', categoria_nome: 'Alimentação', valor: 45.9, moeda_original: null, valor_original: null, total_parcelas: 1, ja_tem_comprovante: false, dias_de_diferenca: 1, mesmo_estabelecimento: true } as const;

  it('descrição, data, valor e a diferença de dias', () => {
    expect(nbsp(textoDaCandidata(candidata))).toBe('Padaria Sol · 24/11/2026 · R$ 45,90 · 1 dia de diferença');
    expect(textoDaCandidata({ ...candidata, dias_de_diferenca: 0 })).toContain('mesma data');
    expect(textoDaCandidata({ ...candidata, dias_de_diferenca: 3 })).toContain('3 dias de diferença');
    expect(textoDaCandidata({ ...candidata, dias_de_diferenca: null })).not.toContain('diferença');
  });

  it('avisa quando já tem comprovante; em dólar mostra os dois valores; sem descrição usa a categoria', () => {
    expect(textoDaCandidata({ ...candidata, ja_tem_comprovante: true })).toContain('já tem comprovante');
    expect(nbsp(textoDaCandidata({ ...candidata, moeda_original: 'USD', valor_original: 20, valor: 112.4 }))).toContain('US$ 20,00 (R$ 112,40)');
    expect(textoDaCandidata({ ...candidata, descricao: null })).toMatch(/^Alimentação/);
  });
});

describe('pacote para o contador (C3)', () => {
  it('atalhos de período, virando o ano e com fevereiro bissexto', () => {
    expect(periodosRapidos('2026-11-30')).toEqual([
      { rotulo: 'Este mês', de: '2026-11-01', ate: '2026-11-30' },
      { rotulo: 'Mês passado', de: '2026-10-01', ate: '2026-10-31' },
      { rotulo: 'Este ano', de: '2026-01-01', ate: '2026-12-31' },
      { rotulo: 'Ano passado', de: '2025-01-01', ate: '2025-12-31' },
    ]);
    expect(periodosRapidos('2027-01-15')[1]).toEqual({ rotulo: 'Mês passado', de: '2026-12-01', ate: '2026-12-31' });
    expect(periodosRapidos('2028-03-10')[1].ate).toBe('2028-02-29');
  });

  it('período: as duas datas e na ordem', () => {
    expect(erroDoPeriodo('2026-01-01', '2026-12-31')).toBeNull();
    expect(erroDoPeriodo('2026-01-01', '2026-01-01')).toBeNull();
    expect(erroDoPeriodo('', '2026-12-31')).toMatch(/Escolha/);
    expect(erroDoPeriodo('2026-12-31', '2026-01-01')).toMatch(/depois/);
  });

  it('caminho da exportação', () => {
    expect(caminhoDaExportacao(7, '2026-01-01', '2026-12-31')).toBe('/comprovantes/exportacao?casa_id=7&de=2026-01-01&ate=2026-12-31');
    expect(caminhoDaExportacao(7, '2026-01-01', '2026-12-31', true)).toBe('/comprovantes/exportacao?casa_id=7&de=2026-01-01&ate=2026-12-31&arquivados=true');
    expect(caminhoDaExportacao(7, '2026-01-01', '2026-12-31', false, ['Médico', 'Doações'], true)).toBe(
      '/comprovantes/exportacao?casa_id=7&de=2026-01-01&ate=2026-12-31&etiquetas=M%C3%A9dico%2CDoa%C3%A7%C3%B5es&pastas=true'
    );
  });
});

describe('leitura da nota (OCR)', () => {
  const vazio = { estabelecimento: '', documento: '12345678000190', dataDocumento: '', valor: null, moeda: 'BRL' as const, observacao: 'minha obs' };

  it('preenche só o que a leitura achou e não toca no CPF/CNPJ nem na observação', () => {
    const r = aplicarCandidatos(vazio, { estabelecimento: 'Padaria Sol', data_documento: '2026-11-25', valor: 45.9, moeda: 'BRL' });
    expect(r).toEqual({ estabelecimento: 'Padaria Sol', documento: '12345678000190', dataDocumento: '2026-11-25', valor: 45.9, moeda: 'BRL', observacao: 'minha obs' });
  });

  it('o que a leitura não achou mantém o que já estava; valor sem moeda mantém a moeda', () => {
    const antes = { ...vazio, estabelecimento: 'Já digitado', dataDocumento: '2026-01-02', valor: 10, moeda: 'USD' as const };
    expect(aplicarCandidatos(antes, { estabelecimento: null, data_documento: null, valor: null, moeda: null })).toEqual(antes);
    expect(aplicarCandidatos(antes, { estabelecimento: null, data_documento: null, valor: 20, moeda: null })).toMatchObject({ valor: 20, moeda: 'USD' });
    expect(aplicarCandidatos(antes, { estabelecimento: null, data_documento: null, valor: 1500, moeda: 'JPY' })).toMatchObject({ valor: 1500, moeda: 'JPY' });
  });

  it('conta quantos campos a leitura achou (moeda não conta sozinha)', () => {
    expect(quantosCandidatos({ estabelecimento: null, data_documento: null, valor: null, moeda: null })).toBe(0);
    expect(quantosCandidatos({ estabelecimento: 'X', data_documento: null, valor: 5, moeda: 'BRL' })).toBe(2);
  });
});
