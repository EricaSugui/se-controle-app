import { api } from './client';
import type {
  CompraParaEstorno,
  ConferenciaDaImportacao,
  CombinacaoPorSoma,
  ConferenciaSaldo,
  DecisaoMovimentoInput,
  DespesaParaVincular,
  ExclusaoImportacao,
  EventoDaTransferencia,
  FaturaCandidata,
  FiltroRevisao,
  ImportacaoExtratoListada,
  OpcaoDeAcerto,
  OpcoesDeTransferencia,
  PreviaExclusaoImportacao,
  ResumoDosVinculos,
  ResumoImportacaoExtrato,
  RevisaoImportacao,
} from '../../types';

// Importação de extrato (P4a). O arquivo vai em base64: o .xls do BTG é
// binário, e quem lê o formato é o backend.
export function importarExtrato(input: {
  cartao_conta_id: number;
  conteudo_base64: string;
  // só para arquivo protegido (PDF ou planilha); vai neste envio e não fica guardada
  senha?: string | null;
  // a pessoa já respondeu que o arquivo é desta conta, apesar do nome diferente
  confirmar_titular?: boolean;
}): Promise<ResumoImportacaoExtrato> {
  return api.post<ResumoImportacaoExtrato>('/importacoes-extrato', input);
}

export function getImportacoesExtrato(): Promise<ImportacaoExtratoListada[]> {
  return api.get<ImportacaoExtratoListada[]>('/importacoes-extrato');
}

// Excluir uma importação feita na conta errada (contrato 3.60.0)
export function getPreviaExclusaoImportacao(id: number): Promise<PreviaExclusaoImportacao> {
  return api.get<PreviaExclusaoImportacao>(`/importacoes-extrato/${id}/exclusao`);
}

export function excluirImportacao(id: number, escolha: { compras: number[]; receitas: number[] }): Promise<ExclusaoImportacao> {
  return api.delete<ExclusaoImportacao>(`/importacoes-extrato/${id}`, escolha);
}

export function getRevisaoImportacao(id: number, filtro: FiltroRevisao = 'todos'): Promise<RevisaoImportacao> {
  return api.get<RevisaoImportacao>(`/importacoes-extrato/${id}/movimentos?filtro=${filtro}`);
}

export function decidirMovimento(id: number, decisao: DecisaoMovimentoInput): Promise<{ id: number; avisos: string[] }> {
  return api.put<{ id: number; avisos: string[] }>(`/movimentos-bancarios/${id}/decisao`, decisao);
}

/** As faturas que uma saída pode ter pago (back 3.62.0). */
export function getFaturasCandidatas(movimentoId: number): Promise<{ candidatas: FaturaCandidata[]; sugerida: number | null }> {
  return api.get<{ candidatas: FaturaCandidata[]; sugerida: number | null }>(`/movimentos-bancarios/${movimentoId}/faturas-candidatas`);
}

/** Liga (ou, com null, solta) a fatura de uma saída já marcada como pagamento de fatura. */
export function ligarFaturaPaga(movimentoId: number, faturaId: number | null): Promise<{ id: number; fatura_id: number | null; avisos: string[] }> {
  return api.put<{ id: number; fatura_id: number | null; avisos: string[] }>(`/movimentos-bancarios/${movimentoId}/fatura`, { fatura_id: faturaId });
}

export function getComprasParaEstorno(movimentoId: number, busca = ''): Promise<CompraParaEstorno[]> {
  const query = busca.trim() ? `?busca=${encodeURIComponent(busca.trim())}` : '';
  return api.get<CompraParaEstorno[]>(`/movimentos-bancarios/${movimentoId}/compras-para-estorno${query}`);
}

export function desfazerDecisaoMovimento(id: number): Promise<void> {
  return api.delete<void>(`/movimentos-bancarios/${id}/decisao`);
}

export function getOpcoesDeTransferencia(movimentoId: number): Promise<OpcoesDeTransferencia> {
  return api.get<OpcoesDeTransferencia>(`/movimentos-bancarios/${movimentoId}/opcoes-de-transferencia`);
}

export function soltarLinhaDaTransferencia(movimentoId: number): Promise<void> {
  return api.delete<void>(`/movimentos-bancarios/${movimentoId}/transferencia`);
}

export function getHistoricoDaTransferencia(transferenciaId: number): Promise<EventoDaTransferencia[]> {
  return api.get<EventoDaTransferencia[]>(`/transferencias/${transferenciaId}/historico`);
}

export function getConferenciaDaImportacao(importacaoId: number): Promise<ConferenciaDaImportacao> {
  return api.get<ConferenciaDaImportacao>(`/importacoes-extrato/${importacaoId}/conferencia-saldo`);
}

export function getConferenciaDaConta(contaId: number, data: string, saldo: number): Promise<ConferenciaSaldo> {
  return api.get<ConferenciaSaldo>(`/cartoes-contas/${contaId}/conferencia-saldo?data=${data}&saldo=${saldo.toFixed(2)}`);
}

export function corrigirSaldoDePartida(contaId: number, { opcao, data, saldo }: OpcaoDeAcerto): Promise<void> {
  return api.post<void>(`/cartoes-contas/${contaId}/correcoes-de-saldo`, { opcao, data, saldo });
}

export function desfazerCorrecaoDeSaldo(contaId: number, correcaoId: number): Promise<void> {
  return api.delete<void>(`/cartoes-contas/${contaId}/correcoes-de-saldo/${correcaoId}`);
}

// P6: várias despesas para uma linha de saída
export function ligarDespesaALinha(movimentoId: number, entrada: { compra_id: number; parcela?: number | null }): Promise<ResumoDosVinculos> {
  return api.post<ResumoDosVinculos>(`/movimentos-bancarios/${movimentoId}/vinculos`, entrada);
}

export function soltarDespesaDaLinha(movimentoId: number, compraId: number, parcela?: number | null): Promise<ResumoDosVinculos> {
  const query = parcela ? `?parcela=${parcela}` : '';
  return api.delete<ResumoDosVinculos>(`/movimentos-bancarios/${movimentoId}/vinculos/${compraId}${query}`);
}

export function getDespesasParaVincular(movimentoId: number, busca = ''): Promise<DespesaParaVincular[]> {
  const query = busca.trim() ? `?busca=${encodeURIComponent(busca.trim())}` : '';
  return api.get<DespesaParaVincular[]>(`/movimentos-bancarios/${movimentoId}/despesas-para-vincular${query}`);
}

export function getCombinacoesPorSoma(movimentoId: number): Promise<CombinacaoPorSoma[]> {
  return api.get<CombinacaoPorSoma[]>(`/movimentos-bancarios/${movimentoId}/combinacoes-por-soma`);
}
