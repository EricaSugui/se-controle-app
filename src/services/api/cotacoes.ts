import { api } from './client';
import type { CotacaoSugerida, MoedaEstrangeira } from '../../types';

/** saida: compra e despesa fixa; entrada: receita e receita fixa (P2b-2). */
export type SentidoCotacao = 'saida' | 'entrada';

// Cotação sugerida para lançar em outra moeda (P2b): a última confirmada da
// casa no mesmo sentido; sem histórico, a PTAX do Banco Central (venda na
// saída, compra na entrada); sem nenhuma, cotacao null.
export function getCotacaoSugerida(casaId: number, moeda: MoedaEstrangeira, sentido: SentidoCotacao = 'saida'): Promise<CotacaoSugerida> {
  return api.get<CotacaoSugerida>(`/cotacoes/sugerida?casa_id=${casaId}&moeda=${moeda}&sentido=${sentido}`);
}
