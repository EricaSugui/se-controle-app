import { api } from './client';
import type { CotacaoSugerida, MoedaEstrangeira } from '../../types';

// Cotação sugerida para lançar em outra moeda (P2b): a última confirmada da
// casa; sem histórico, a PTAX do Banco Central; sem nenhuma, cotacao null.
export function getCotacaoSugerida(casaId: number, moeda: MoedaEstrangeira): Promise<CotacaoSugerida> {
  return api.get<CotacaoSugerida>(`/cotacoes/sugerida?casa_id=${casaId}&moeda=${moeda}&sentido=saida`);
}
