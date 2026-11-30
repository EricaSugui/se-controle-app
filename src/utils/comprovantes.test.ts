import { describe, expect, it } from '@jest/globals';
import {
  bytesDoBase64,
  dadosDaNota,
  dadosParaApi,
  deslocarCompetencia,
  detalheDoComprovante,
  erroDoDocumento,
  formatarDocumento,
  linhasDaSugestao,
  tamanhoCabe,
  temDadosDaNota,
  textoTamanho,
  tituloDoComprovante,
} from './comprovantes';
import type { Comprovante } from '../types';

const nbsp = (t: string) => t.replace(/ /g, ' ');

const base: Comprovante = {
  id: 1, casa_id: 1, enviado_por_id: 2, compra_id: null, nome_original: 'nota-padaria.jpg', tipo_conteudo: 'image/jpeg',
  tamanho_bytes: 850 * 1024, sha256: 'a'.repeat(64), ativo: true, created_at: '2026-11-25T10:00:00Z', pode_editar: true,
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
