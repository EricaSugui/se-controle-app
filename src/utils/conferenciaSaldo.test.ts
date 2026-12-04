import { describe, expect, it } from '@jest/globals';
import {
  avisosDaConferencia, comSinal, confere, gruposDaConferencia, motivoSemComparacao, quantidadeDoGrupo, textoDaCorrecao, textoDaOpcao, textoSaldoDePartida,
} from './conferenciaSaldo';
import type { ConferenciaSaldo } from '../types';

const base: ConferenciaSaldo = {
  conta: { id: 1, nome: 'Conta', saldo_base: 1000, saldo_base_data: '2026-08-31' },
  data: '2026-09-30',
  saldo_banco: 1000,
  situacao: 'ok',
  saldo_tenencia: 1000,
  diferenca: 0,
  linhas_sem_efeito: { total: 0, itens: [] },
  faturas: { total: 0, pagas: [], contadas: [] },
  lancamentos_sem_linha: { total: 0, itens: [] },
  datas_ou_valores: { total: 0, itens: [] },
  sem_explicacao: 0,
  dias: [],
  primeiro_dia_diferente: null,
  dias_sao_pista: false,
  sem_extrato: [],
  dia_em_aberto: false,
  no_inicio: null,
  opcoes_de_acerto: [],
  ultimo_ajuste: null,
};
const item = { tipo: 'linha' as const, id: 1, data: '2026-09-02', valor: -10, descricao: 'x' };

describe('conferência de saldo', () => {
  it('confere só quando a comparação existe e a diferença é zero', () => {
    expect(confere(base)).toBe(true);
    expect(confere({ ...base, diferenca: -5 })).toBe(false);
    expect(confere({ ...base, situacao: 'sem_saldo_base', diferenca: null })).toBe(false);
  });

  it('mostra só os grupos com itens', () => {
    const grupos = gruposDaConferencia({ ...base, faturas: { total: -300, pagas: [], contadas: [item] } });
    expect(grupos.map((g) => g.chave)).toEqual(['faturas']);
    expect(grupos[0].blocos.map((b) => b.titulo)).toEqual(['Contado no Tenência']);
    expect(quantidadeDoGrupo(grupos[0])).toBe(1);
  });

  it('escreve o sinal por extenso', () => {
    expect(comSinal(200)).toMatch(/^\+ R\$/);
    expect(comSinal(-50)).toMatch(/^− R\$/);
    expect(comSinal(0)).toMatch(/^R\$/);
  });

  it('avisa trecho sem extrato e, no Itaú, que o primeiro dia é só pista', () => {
    const avisos = avisosDaConferencia({
      ...base,
      diferenca: 10,
      primeiro_dia_diferente: '2026-09-05',
      dias_sao_pista: true,
      sem_extrato: [{ de: '2026-09-01', ate: '2026-09-01' }],
    });
    expect(avisos[0]).toContain('01/09/2026');
    expect(avisos[1]).toContain('pista');
  });

  it('explica por que não há comparação', () => {
    expect(motivoSemComparacao(base)).toBeNull();
    expect(motivoSemComparacao({ ...base, situacao: 'antes_do_saldo_base' })).toContain('31/08/2026');
  });

  it('quando a diferença já existe no começo do extrato, diz isso em vez do primeiro dia', () => {
    const avisos = avisosDaConferencia({
      ...base,
      diferenca: 900,
      primeiro_dia_diferente: '2026-09-01',
      no_inicio: { data: '2026-09-01', banco: 1000, tenencia: 100, diferenca: 900 },
    });
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain('já vinha de antes');
  });

  it('descreve o saldo de partida, as opções e a correção feita', () => {
    expect(textoSaldoDePartida(base)).toContain('31/08/2026');
    const opcao = textoDaOpcao({ opcao: 'inicio_extrato', data: '2026-09-01', saldo: 1000, diferenca_depois: 48 }, '2026-09-30');
    expect(opcao.titulo).toBe('Começar pelo início deste extrato');
    expect(opcao.depois).toContain('+ R$');
    expect(textoDaCorrecao(base)).toBeNull();
    expect(
      textoDaCorrecao({
        ...base,
        ultimo_ajuste: { id: 1, saldo_anterior: null, data_anterior: null, saldo_novo: 1, data_nova: '2026-09-01', feito_por_nome: 'Ana', criado_em: '2026-09-02T10:00:00Z', pode_desfazer: true },
      })
    ).toContain('antes: não havia');
  });
});
