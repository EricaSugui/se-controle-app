import { describe, expect, it } from '@jest/globals';
import { arquivoRecebido, destinoProvavel, esquecerRecebido, guardarRecebido, nomeDoRecebido } from './arquivoRecebido';
import { redirectSystemPath } from '../../app/+native-intent';

describe('arquivo recebido pelo menu de compartilhar', () => {
  it('sugere extrato para planilha e OFX, comprovante para foto, nada para PDF', () => {
    expect(destinoProvavel({ nome: 'extrato.ofx', tipo: 'application/octet-stream' })).toBe('extrato');
    expect(destinoProvavel({ nome: 'Fatura.XLSX', tipo: null })).toBe('extrato');
    expect(destinoProvavel({ nome: 'IMG_1234.jpg', tipo: 'image/jpeg' })).toBe('comprovante');
    expect(destinoProvavel({ nome: 'documento.pdf', tipo: 'application/pdf' })).toBeNull();
  });

  it('usa o nome informado ou o fim do endereço', () => {
    expect(nomeDoRecebido(' fatura.pdf ', 'content://x/1')).toBe('fatura.pdf');
    expect(nomeDoRecebido(null, 'content://downloads/extrato%20itau.txt')).toBe('extrato itau.txt');
    expect(nomeDoRecebido('', 'content://x/')).toBe('arquivo');
  });

  it('guarda até ser usado ou esquecido', () => {
    guardarRecebido({ uri: 'content://x/1', nome: 'a.pdf', tipo: 'application/pdf', tamanho: 10 });
    expect(arquivoRecebido()?.nome).toBe('a.pdf');
    esquecerRecebido();
    expect(arquivoRecebido()).toBeNull();
  });

  it('o endereço do compartilhamento leva à tela que recebe; os outros seguem', () => {
    expect(redirectSystemPath({ path: 'secontrolern://expo-sharing', initial: true })).toBe('/mais/receber-arquivo');
    expect(redirectSystemPath({ path: '/expo-sharing', initial: false })).toBe('/mais/receber-arquivo');
    expect(redirectSystemPath({ path: '/mais/importar-extrato', initial: false })).toBe('/mais/importar-extrato');
  });
});
