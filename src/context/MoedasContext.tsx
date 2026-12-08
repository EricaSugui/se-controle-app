import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getCasas } from '../services/api/casas';
import { formatCurrency } from '../utils/formatters';
import { MOEDA_DA_CASA } from '../utils/moeda';
import { nomeCasa } from '../utils/casas';
import { useAuth } from './AuthContext';
import type { MoedaDaCasa, PaisFiscal } from '../types';

// Moeda de cada casa (P2). Todo valor oficial de uma casa é na moeda dela, então
// as telas pedem a moeda pelo id da casa. Enquanto a lista não chega (ou para
// uma casa desconhecida), vale o real: era assim em todas as casas até aqui.

type MoedasContextValue = {
  /** Moeda da casa; reais se a casa não é conhecida (ainda). */
  moedaDaCasa: (casaId: number | null | undefined) => MoedaDaCasa;
  /** País da casa; undefined se a casa não é conhecida (ainda). */
  paisDaCasa: (casaId: number | null | undefined) => PaisFiscal | undefined;
  /** Rótulo curto de um item com casa: o nome do espaço pessoal, ou "Casa". */
  rotuloDaCasa: (casaId: number) => string;
  /** Recarrega depois de criar ou mudar uma casa. */
  recarregar: () => Promise<void>;
  /**
   * Moedas das casas da pessoa, sem repetir (a dos reais primeiro). Com mais de
   * uma, as telas que juntam casas mostram uma moeda de cada vez: nenhuma
   * soma mistura moedas.
   */
  moedasDasCasas: MoedaDaCasa[];
  /** A moeda que as telas de várias casas estão mostrando (some quando só há uma). */
  moedaEmFoco: MoedaDaCasa;
  escolherMoedaEmFoco: (moeda: MoedaDaCasa) => void;
};

const padrao: MoedasContextValue = {
  moedaDaCasa: () => MOEDA_DA_CASA,
  paisDaCasa: () => undefined,
  rotuloDaCasa: () => 'Casa',
  recarregar: async () => {},
  moedasDasCasas: [MOEDA_DA_CASA],
  moedaEmFoco: MOEDA_DA_CASA,
  escolherMoedaEmFoco: () => {},
};
const MoedasContext = createContext<MoedasContextValue>(padrao);

export function MoedasProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [moedas, setMoedas] = useState<Record<number, MoedaDaCasa>>({});
  const [paises, setPaises] = useState<Record<number, PaisFiscal | undefined>>({});
  const [espacos, setEspacos] = useState<Record<number, string>>({});
  const [escolhida, setEscolhida] = useState<MoedaDaCasa | null>(null);

  const recarregar = useCallback(async () => {
    if (user == null) {
      setMoedas({});
      setPaises({});
      setEspacos({});
      return;
    }
    try {
      const casas = await getCasas();
      setMoedas(Object.fromEntries(casas.map((c) => [c.id, c.moeda ?? MOEDA_DA_CASA])));
      setPaises(Object.fromEntries(casas.map((c) => [c.id, c.pais])));
      setEspacos(Object.fromEntries(casas.filter((c) => c.pessoal).map((c) => [c.id, nomeCasa(c)])));
    } catch {
      // sem a lista, cada tela cai no real até a próxima carga
    }
  }, [user]);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  const valor = useMemo<MoedasContextValue>(() => {
    const distintas: MoedaDaCasa[] = Array.from(new Set(Object.values(moedas)));
    const base: MoedaDaCasa[] = distintas.length > 0 ? distintas : ['BRL'];
    const moedasDasCasas = base.sort((a, b) => (a === MOEDA_DA_CASA ? -1 : b === MOEDA_DA_CASA ? 1 : a.localeCompare(b)));
    return {
      moedaDaCasa: (id) => (id != null ? moedas[id] : undefined) ?? MOEDA_DA_CASA,
      paisDaCasa: (id) => (id != null ? paises[id] : undefined),
      rotuloDaCasa: (id) => espacos[id] ?? 'Casa',
      recarregar,
      moedasDasCasas,
      // a escolhida só vale se a pessoa ainda tem casa nessa moeda
      moedaEmFoco: escolhida && moedasDasCasas.includes(escolhida) ? escolhida : moedasDasCasas[0],
      escolherMoedaEmFoco: setEscolhida,
    };
  }, [moedas, paises, espacos, recarregar, escolhida]);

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

/**
 * Para telas que juntam várias casas: só as casas na moeda em foco entram, e os
 * valores saem nela. `daCasa` diz de que casa é cada item (null/undefined =
 * sem casa, que vale reais).
 */
export function useMoedaEmFoco() {
  const { moedaDaCasa, moedaEmFoco, moedasDasCasas, escolherMoedaEmFoco } = useMoedas();
  const noFoco = useCallback(<T,>(itens: T[], daCasa: (item: T) => number | null | undefined) => itens.filter((i) => moedaDaCasa(daCasa(i)) === moedaEmFoco), [moedaDaCasa, moedaEmFoco]);
  const formatar = useCallback((valor: number) => formatCurrency(valor, moedaEmFoco), [moedaEmFoco]);
  return { moedaEmFoco, moedasDasCasas, escolherMoedaEmFoco, noFoco, formatar, temVariasMoedas: moedasDasCasas.length > 1 };
}
