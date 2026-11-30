import { useEffect, useState } from 'react';
import { getCotacaoSugerida, type SentidoCotacao } from '@/src/services/api/cotacoes';
import type { CotacaoSugerida, MoedaEstrangeira } from '@/src/types';

/**
 * Cotação sugerida para a casa e a moeda (P2b). null enquanto não há moeda
 * estrangeira ou casa escolhida, ou enquanto carrega. Falha da API vira
 * "sem sugestão" (a pessoa digita o valor em reais).
 */
export function useCotacaoSugerida(casaId: number | null, moeda: MoedaEstrangeira | null, sentido: SentidoCotacao = 'saida') {
  const [cotacao, setCotacao] = useState<CotacaoSugerida | null>(null);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    setCotacao(null);
    if (casaId == null || moeda == null) return;
    let ativo = true;
    setCarregando(true);
    getCotacaoSugerida(casaId, moeda, sentido)
      .then((c) => ativo && setCotacao(c))
      .catch(() => ativo && setCotacao({ cotacao: null, fonte: null, data_referencia: null }))
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, [casaId, moeda, sentido]);

  return { cotacao, carregando };
}
