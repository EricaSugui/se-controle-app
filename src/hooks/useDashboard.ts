import { useCallback } from 'react';
import { getDashboard } from '../services/api/dashboard';
import { competenciaAtual } from '../utils/competencia';
import { useDadosDaTela } from './useDadosDaTela';
import type { Dashboard } from '../types';

type State =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'success'; data: Dashboard };

export function useDashboard(
  competencia = competenciaAtual(),
  eixo: 'caixa' | 'competencia' = 'caixa',
  casaId?: number
): State {
  const buscar = useCallback(() => getDashboard(competencia, eixo, casaId), [competencia, eixo, casaId]);
  const { dados, carregando, erro } = useDadosDaTela<Dashboard>(buscar);

  if (erro) return { status: 'error', error: erro };
  if (carregando || !dados) return { status: 'loading' };
  return { status: 'success', data: dados };
}
