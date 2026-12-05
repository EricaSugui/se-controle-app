import { describe, expect, it } from '@jest/globals';
import { cabeTransferencia, decisaoDaEscolha, escolhaInicial, textoDaRegistrada, tituloDaTransferencia } from './transferencia';

const conta = (id: number, repasse = false) => ({ id, nome: `Conta ${id}`, tipo: 'debito' as const, titular_nome: repasse ? 'Bia' : 'Ana', repasse });
const registrada = (id: number) => ({
  id, outra_conta_nome: 'Corrente', outra_titular_nome: 'Ana', repasse: false, valor: 500, data: '2026-09-05', dias_de_diferenca: 2,
});

describe('transferência na revisão', () => {
  it('aparece em conta, mesmo sem outra cadastrada, e nunca em fatura', () => {
    expect(cabeTransferencia([], 'debito')).toBe(true);
    expect(cabeTransferencia([conta(1)], 'credito')).toBe(false);
    expect(cabeTransferencia(undefined, 'debito')).toBe(false);
  });

  it('marca a transferência que espera a linha, sem propor criar outra', () => {
    const m = { transferencias_registradas: [registrada(9)] };
    expect(decisaoDaEscolha(escolhaInicial(m, [conta(1)]))).toEqual({ transferencia_id: 9 });
    const duas = { transferencias_registradas: [registrada(9), registrada(10)] };
    expect(decisaoDaEscolha(escolhaInicial(duas, [conta(1)]))).toBeNull();
  });

  it('usa a conta da sugestão, ou a única que existe', () => {
    const m = {};
    expect(decisaoDaEscolha(escolhaInicial(m, [conta(1), conta(2)], { origem: 'memoria', decisao: 'transferencia', conta_id: 2 }))).toEqual({
      transferencia_nova: { conta_id: 2 },
    });
    expect(decisaoDaEscolha(escolhaInicial(m, [conta(1)]))).toEqual({ transferencia_nova: { conta_id: 1 } });
    expect(decisaoDaEscolha(escolhaInicial(m, [conta(1), conta(2)]))).toBeNull();
  });

  it('repasse não vem marcado sozinho e diz para quem foi', () => {
    expect(decisaoDaEscolha(escolhaInicial({}, [conta(1, true)]))).toBeNull();
    expect(decisaoDaEscolha(escolhaInicial({}, [conta(1), conta(2, true)]))).toEqual({ transferencia_nova: { conta_id: 1 } });
    expect(tituloDaTransferencia('para', { repasse: true, outra_conta_nome: 'Corrente', outra_titular_nome: 'Bia' })).toBe('Repasse para Bia (Corrente)');
    expect(tituloDaTransferencia('de', { repasse: true, outra_conta_nome: null, outra_titular_nome: 'Bia' })).toBe('Repasse de Bia');
  });

  it('diz o lado e a diferença de dias', () => {
    expect(textoDaRegistrada(registrada(9), false)).toEqual({ titulo: 'Transferência de Corrente', detalhe: '05/09/2026 (2 dias de diferença)' });
    expect(textoDaRegistrada({ ...registrada(9), outra_conta_nome: null, dias_de_diferenca: 0 }, true)).toEqual({
      titulo: 'Transferência para outra conta', detalhe: '05/09/2026',
    });
  });
});
