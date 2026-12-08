import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { CARGA_INICIAL, Carga, criarCarregador } from '../utils/carregador';

/**
 * Busca os dados a cada foco da tela, mantendo à vista o que já foi carregado.
 * `buscar` precisa ser memorizada (useCallback) com os filtros como dependências.
 */
export function useDadosDaTela<T>(buscar: () => Promise<T>) {
  const [carga, setCarga] = useState<Carga<T>>(CARGA_INICIAL);
  const [carregar] = useState(() => criarCarregador<T>(setCarga));
  const recarregar = useCallback(() => {
    void carregar(buscar);
  }, [carregar, buscar]);
  useFocusEffect(recarregar);
  return { ...carga, recarregar };
}
