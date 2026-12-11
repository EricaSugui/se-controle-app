import { describe, expect, it, jest } from '@jest/globals';
import { definirManutencao, ehErroDeManutencao, lerManutencao, ouvirManutencao } from './manutencao';

describe('manutenção', () => {
  it('reconhece só o 503 com o código da manutenção', () => {
    expect(ehErroDeManutencao(503, 'manutencao')).toBe(true);
    expect(ehErroDeManutencao(503, undefined)).toBe(false);
    expect(ehErroDeManutencao(400, 'manutencao')).toBe(false);
  });

  it('avisa quem ouve só quando o estado muda', () => {
    const ouvir = jest.fn();
    const parar = ouvirManutencao(ouvir);
    definirManutencao({ ativa: true, mensagem: 'x' });
    definirManutencao({ ativa: true, mensagem: 'x' });
    expect(ouvir).toHaveBeenCalledTimes(1);
    expect(lerManutencao()).toEqual({ ativa: true, mensagem: 'x' });
    definirManutencao({ ativa: false, mensagem: null });
    expect(ouvir).toHaveBeenCalledTimes(2);
    parar();
  });
});
