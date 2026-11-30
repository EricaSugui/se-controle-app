import { useEffect, useState } from 'react';
import { getNaturezasFiscais } from '@/src/services/api/fiscal';
import type { NaturezasDaCasa } from '@/src/types';

/**
 * Catálogo de naturezas fiscais do país da casa. `dados` fica null enquanto
 * carrega ou se falhar (aí a marcação simplesmente não aparece); com
 * `naturezas` vazio, o país da casa ainda não tem catálogo.
 */
export function useNaturezasFiscais(casaId: number | null) {
  const [dados, setDados] = useState<NaturezasDaCasa | null>(null);

  useEffect(() => {
    setDados(null);
    if (casaId == null) return;
    let ativo = true;
    getNaturezasFiscais(casaId)
      .then((d) => ativo && setDados(d))
      .catch(() => ativo && setDados(null));
    return () => {
      ativo = false;
    };
  }, [casaId]);

  return dados;
}
