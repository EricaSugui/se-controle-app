import { describe, expect, it } from '@jest/globals';
import { ChaveDeEnvio, mensagemDeErroAoSalvar, novoUuid } from './chaveDeEnvio';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('chave de envio', () => {
  it('gera UUID v4 e não repete', () => {
    const a = novoUuid();
    expect(a).toMatch(UUID_V4);
    expect(novoUuid()).not.toBe(a);
  });

  it('funciona sem crypto (Android)', () => {
    const original = (globalThis as any).crypto;
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    try {
      expect(novoUuid()).toMatch(UUID_V4);
    } finally {
      Object.defineProperty(globalThis, 'crypto', { value: original, configurable: true });
    }
  });

  it('mantém a chave enquanto o conteúdo é o mesmo, mesmo com a ordem dos campos trocada', () => {
    const c = new ChaveDeEnvio();
    const a = c.obter({ valor: 10, data: '2026-12-09' });
    expect(c.obter({ data: '2026-12-09', valor: 10 })).toBe(a);
    expect(c.obter({ valor: 10, data: '2026-12-09', descricao: undefined })).toBe(a);
  });

  it('muda a chave quando a pessoa muda os dados', () => {
    const c = new ChaveDeEnvio();
    const a = c.obter({ valor: 10 });
    expect(c.obter({ valor: 11 })).not.toBe(a);
  });

  it('renovar gera outra chave mesmo com o mesmo conteúdo (lançamento novo igual ao anterior)', () => {
    const c = new ChaveDeEnvio();
    const a = c.obter({ valor: 10 });
    c.renovar();
    expect(c.obter({ valor: 10 })).not.toBe(a);
  });

  it('erro sem status (rede) diz que pode tentar de novo; erro da API mantém a mensagem', () => {
    expect(mensagemDeErroAoSalvar(new TypeError('Network request failed'))).toMatch(/Salvar de novo/);
    expect(mensagemDeErroAoSalvar(Object.assign(new Error('valor inválido'), { status: 400 }))).toBe('valor inválido');
  });
});
