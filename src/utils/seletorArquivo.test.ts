import { describe, expect, it } from '@jest/globals';
import { tipoDoArquivo, tiposDoSeletor } from './seletorArquivo';

describe('tiposDoSeletor', () => {
  it('fica só com os tipos MIME: o seletor do aparelho não entende extensão', () => {
    expect(tiposDoSeletor('image/*,application/pdf,.heic,.heif')).toEqual(['image/*', 'application/pdf']);
  });

  it('sem nenhum tipo MIME, libera qualquer arquivo', () => {
    expect(tiposDoSeletor('.ofx,.txt')).toEqual(['*/*']);
  });
});

describe('tipoDoArquivo', () => {
  it('usa o tipo informado pelo aparelho', () => {
    expect(tipoDoArquivo('nota', 'image/png')).toBe('image/png');
  });

  it('sem tipo (ou genérico), deduz pela extensão', () => {
    expect(tipoDoArquivo('Nota.JPG', undefined)).toBe('image/jpeg');
    expect(tipoDoArquivo('fatura.pdf', 'application/octet-stream')).toBe('application/pdf');
    expect(tipoDoArquivo('foto.heic', '')).toBe('image/heic');
  });

  it('extensão desconhecida fica genérica (o back detecta pelo conteúdo)', () => {
    expect(tipoDoArquivo('extrato.ofx', null)).toBe('application/octet-stream');
  });
});
