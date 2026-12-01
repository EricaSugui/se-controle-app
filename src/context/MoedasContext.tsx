import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getCasas } from '../services/api/casas';
import { formatCurrency } from '../utils/formatters';
import { MOEDA_DA_CASA } from '../utils/moeda';
import { useAuth } from './AuthContext';
import type { MoedaDaCasa } from '../types';

// Moeda de cada casa (P2). Todo valor oficial de uma casa é na moeda dela, então
// as telas pedem a moeda pelo id da casa. Enquanto a lista não chega (ou para
// uma casa desconhecida), vale o real: era assim em todas as casas até aqui.

type MoedasContextValue = {
  /** Moeda da casa; reais se a casa não é conhecida (ainda). */
  moedaDaCasa: (casaId: number | null | undefined) => MoedaDaCasa;
  /** Recarrega depois de criar ou mudar uma casa. */
  recarregar: () => Promise<void>;
};

const padrao: MoedasContextValue = { moedaDaCasa: () => MOEDA_DA_CASA, recarregar: async () => {} };
const MoedasContext = createContext<MoedasContextValue>(padrao);

export function MoedasProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [moedas, setMoedas] = useState<Record<number, MoedaDaCasa>>({});

  const recarregar = useCallback(async () => {
    if (user == null) {
      setMoedas({});
      return;
    }
    try {
      const casas = await getCasas();
      setMoedas(Object.fromEntries(casas.map((c) => [c.id, c.moeda ?? MOEDA_DA_CASA])));
    } catch {
      // sem a lista, cada tela cai no real até a próxima carga
    }
  }, [user]);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  const valor = useMemo<MoedasContextValue>(
    () => ({ moedaDaCasa: (id) => (id != null ? moedas[id] : undefined) ?? MOEDA_DA_CASA, recarregar }),
    [moedas, recarregar]
  );

  return <MoedasContext.Provider value={valor}>{children}</MoedasContext.Provider>;
}

export function useMoedas(): MoedasContextValue {
  return useContext(MoedasContext);
}

/** Moeda de uma casa. */
export function useMoedaDaCasa(casaId: number | null | undefined): MoedaDaCasa {
  return useMoedas().moedaDaCasa(casaId);
}

/** Formata um valor na moeda da casa: `const fmt = useFormatadorDaCasa(casaId); fmt(12)`. */
export function useFormatadorDaCasa(casaId: number | null | undefined): (valor: number) => string {
  const moeda = useMoedaDaCasa(casaId);
  return useCallback((valor: number) => formatCurrency(valor, moeda), [moeda]);
}
