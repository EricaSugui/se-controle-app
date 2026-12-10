import { describe, expect, it } from '@jest/globals';
import { acaoDeEdicao, mensagemDeExclusao, MOTIVO_SEM_PERMISSAO, type DespesaParaAcao } from './acaoDaDespesa';

const base: DespesaParaAcao = { podeEditar: true, emAcerto: false, totalParcelas: 1, moedaOriginal: null, ehEstorno: false, canceladas: 0 };

describe('acaoDeEdicao', () => {
  it('fora de acerto, com permissão, edita', () => {
    expect(acaoDeEdicao(base)).toEqual({ tipo: 'editar' });
    expect(acaoDeEdicao({ ...base, totalParcelas: 3 })).toEqual({ tipo: 'editar' });
  });

  it('sem permissão não oferece nada, com o motivo', () => {
    expect(acaoDeEdicao({ ...base, podeEditar: false, emAcerto: true })).toEqual({ tipo: 'nenhuma', motivo: MOTIVO_SEM_PERMISSAO });
  });

  it('acertada à vista corrige o valor', () => {
    expect(acaoDeEdicao({ ...base, emAcerto: true })).toEqual({ tipo: 'corrigir' });
  });

  it('acertada parcelada, em outra moeda ou com parcelas canceladas só se exclui', () => {
    for (const d of [{ totalParcelas: 4 }, { moedaOriginal: 'USD' }, { canceladas: 1 }]) {
      expect(acaoDeEdicao({ ...base, emAcerto: true, ...d })).toMatchObject({ tipo: 'nenhuma', motivo: expect.stringContaining('exclua') });
    }
  });

  it('estorno acertado não se corrige', () => {
    expect(acaoDeEdicao({ ...base, emAcerto: true, ehEstorno: true }).tipo).toBe('nenhuma');
  });
});

describe('mensagemDeExclusao', () => {
  it('fora de acerto, as parcelas somem', () => {
    expect(mensagemDeExclusao({ descricao: 'Mercado', emAcerto: false, acertoEm: null, grupoPartes: 0 }))
      .toBe('Deseja excluir esta despesa (Mercado)? Todas as parcelas serão removidas.');
  });

  it('acertada avisa que fica cancelada e diz o acerto', () => {
    const m = mensagemDeExclusao({ descricao: null, emAcerto: true, acertoEm: '2026-12-05T09:00:00.000Z', grupoPartes: 0 });
    expect(m).toContain('já entrou no acerto de 05/12/2026');
    expect(m).toContain('fica cancelada');
    expect(m).not.toContain('removidas');
  });

  it('compra em partes pergunta pelas partes', () => {
    expect(mensagemDeExclusao({ descricao: null, emAcerto: false, acertoEm: null, grupoPartes: 2 }))
      .toContain('paga por 2 meios');
  });
});
