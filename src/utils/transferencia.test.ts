import { describe, expect, it } from '@jest/globals';
import { cabeTransferencia, decisaoDaEscolha, escolhaInicial, paresDaImportacao, situacaoCurta, textoDaDiferenca, textoDaSituacao, textoDeDesfazer, textoDoEvento, textoDaRegistrada, tituloDaTransferencia, tituloDoPar } from './transferencia';
import type { MovimentoRevisao } from '../types';

const conta = (id: number, repasse = false) => ({ id, nome: `Conta ${id}`, tipo: 'debito' as const, titular_nome: repasse ? 'Bia' : 'Ana', repasse });
const registrada = (id: number) => ({
  id, outra_conta_nome: 'Corrente', outra_titular_nome: 'Ana', repasse: false, valor: 500, data: '2026-09-05', dias_de_diferenca: 2,
});

const par = (movimento_id: number, repasse = false, unico = true) => ({
  movimento_id, conta_id: 2, conta_nome: 'Outro banco', titular_nome: repasse ? 'Bia' : 'Ana', repasse, data: '2026-09-06',
  valor: 500, titulo: 'PIX', dias_de_diferenca: 1, unico,
});
const linha = (id: number, pares: ReturnType<typeof par>[]) => ({ id, valor: -500, pares_de_transferencia: pares }) as unknown as MovimentoRevisao;

describe('pares entre extratos', () => {
  it('separa transferências, repasses e o que precisa de escolha', () => {
    const r = paresDaImportacao([linha(1, [par(11)]), linha(2, [par(12, true)]), linha(3, [par(13, false, false), par(14, false, false)]), linha(4, [par(15, false, false)]), linha(5, [])]);
    expect([r.transferencias.map((p) => p.movimento.id), r.repasses.map((p) => p.movimento.id), r.aEscolher.map((m) => m.id)]).toEqual([[1], [2], [3, 4]]);
  });

  it('abre a linha com o par marcado quando não há dúvida', () => {
    expect(decisaoDaEscolha(escolhaInicial(linha(1, [par(11)]), [conta(1)]))).toEqual({ transferencia_par: { movimento_id: 11 } });
    expect(decisaoDaEscolha(escolhaInicial(linha(3, [par(13, false, false), par(14, false, false)]), [conta(1)]))).toBeNull();
    expect(tituloDoPar({ valor: -500 }, par(11))).toBe('Transferência para Outro banco');
    expect(tituloDoPar({ valor: 500 }, par(12, true))).toBe('Repasse de Bia (Outro banco)');
  });
});

describe('repasse escolhendo só a pessoa', () => {
  const registro = {
    sentido: 'para' as const, outra_conta_nome: null, outra_conta_tipo: 'debito' as const, outra_titular_nome: 'Bia',
    repasse: true, falta_outro_lado: true, pendente_de_confirmacao: true, quita_casa_nome: 'Casa',
  };

  it('a escolha vira a decisão, com o acerto só quando marcado', () => {
    expect(decisaoDaEscolha({ transferenciaId: null, contaId: null, pessoaId: 7 })).toEqual({ repasse_pessoa: { pessoa_id: 7 } });
    expect(decisaoDaEscolha({ transferenciaId: null, contaId: null, pessoaId: 7, quitaCasaId: 3 })).toEqual({ repasse_pessoa: { pessoa_id: 7, quita_casa_id: 3 } });
    expect(decisaoDaEscolha({ transferenciaId: null, contaId: 2, quitaCasaId: 3 })).toEqual({ transferencia_nova: { conta_id: 2, quita_casa_id: 3 } });
  });

  it('diz o que falta e o que acontece com o acerto', () => {
    expect(situacaoCurta(registro)).toBe('pendente de confirmação');
    expect(textoDaSituacao(registro)).toBe('Repasse para Bia. Pendente: falta Bia confirmar e dizer em que conta foi. Quita o acerto em Casa quando for confirmado.');
    expect(situacaoCurta({ ...registro, contestado: true })).toBe('contestado');
    const confirmado = { ...registro, pendente_de_confirmacao: false, falta_outro_lado: false, outra_conta_nome: 'Corrente' };
    expect(textoDaSituacao(confirmado)).toBe('Repasse para Bia (Corrente). Quitou o acerto em Casa.');
    expect(textoDeDesfazer(confirmado)).toMatch(/pagamento no acerto de Casa é removido/);
  });
});

describe('casos difíceis', () => {
  it('mostra os dois valores e a diferença', () => {
    expect(textoDaDiferenca(-500, 500)).toBe('Mesmo valor nas duas contas.');
    expect(textoDaDiferenca(-500, 490).replace(/\s/g, ' ')).toBe('Aqui R$ 500,00, na outra conta R$ 490,00: diferença de R$ 10,00. Cada conta usa o próprio valor.');
  });

  it('conta o histórico em português', () => {
    expect(textoDoEvento({ tipo: 'linha_solta', pessoa_nome: 'Ana', conta_nome: null, em: '2026-09-05T15:00:00Z' })).toBe('05/09/2026 · Ana soltou a linha de outra conta');
    expect(textoDoEvento({ tipo: 'desfeita', pessoa_nome: null, conta_nome: null, em: '2026-09-05T15:00:00Z' })).toBe('05/09/2026 · Alguém desfez');
  });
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
