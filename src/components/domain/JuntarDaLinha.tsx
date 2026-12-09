import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { getCompra } from '@/src/services/api/compras';
import { JuntarComOutraDespesa } from '@/src/components/domain/JuntarComOutraDespesa';
import { ehEstorno } from '@/src/utils/estorno';
import { cores } from '@/src/theme/tokens';
import type { Compra } from '@/src/types';

type Props = {
  compraId: number;
  moeda: string;
  /** Depois de juntar: o painel recarrega a linha. */
  onJuntado: () => void;
};

// Na linha do extrato já ligada a uma despesa: "esta despesa é só uma parte da compra?". Cada linha do banco
// traz o valor de um meio; a outra parte costuma estar na linha do outro extrato. Aqui a despesa ligada é a
// principal da junção. Plano: docs/planos/compra-paga-por-dois-meios.md (workspace).
export function JuntarDaLinha({ compraId, moeda, onJuntado }: Props) {
  const [compra, setCompra] = useState<Compra | null>(null);

  useEffect(() => {
    let atual = true;
    setCompra(null);
    getCompra(compraId)
      .then((c) => atual && setCompra(c))
      .catch(() => {});
    return () => { atual = false; };
  }, [compraId]);

  if (!compra || !compra.pode_editar || ehEstorno(compra) || compra.moeda_original || compra.em_acerto) return null;
  if (compra.grupo_id && (compra.grupo_partes ?? 0) >= 2) {
    return <Text style={{ fontSize: 13, color: cores.textoSuave }}>Parte de uma compra paga por mais de um meio ({compra.grupo_posicao} de {compra.grupo_partes}).</Text>;
  }
  return <JuntarComOutraDespesa compra={compra} moeda={moeda} onJuntado={onJuntado} />;
}
