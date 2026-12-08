import { espacoPessoal } from '@/src/utils/casas';
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { EscolhaPaisEMoeda } from '@/src/components/domain/EscolhaPaisEMoeda';
import { useMoedas } from '@/src/context/MoedasContext';
import { definirMoedaDaCasa, getCasas } from '@/src/services/api/casas';
import { definirPaisDaCasa } from '@/src/services/api/fiscal';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { ROTULO_PAIS } from '@/src/utils/fiscal';
import { moedaSugeridaPeloPais } from '@/src/utils/moeda';
import type { Casa, MoedaEstrangeira, PaisFiscal } from '@/src/types';

type Props = {
  /** Uma casa compartilhada; omita e use `pessoal` para o espaço pessoal. */
  casaId?: number;
  pessoal?: boolean;
  /** Só admin da casa muda; os outros veem. */
  podeEditar: boolean;
};

/**
 * País e moeda de uma casa que já existe. O país ajuda a ler as notas (e,
 * com a jornada fiscal ligada, escolhe as naturezas de dedutível; trocar
 * desfaz as marcações). A moeda só muda antes do primeiro lançamento: o back
 * recusa depois.
 */
export function PaisEMoedaDaCasa({ casaId, pessoal = false, podeEditar }: Props) {
  const { recarregar } = useMoedas();
  const [casa, setCasa] = useState<Casa | null>(null);
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(() => {
    getCasas()
      .then((todas) => setCasa(pessoal ? espacoPessoal(todas) ?? null : todas.find((c) => c.id === casaId) ?? null))
      .catch(() => setCasa(null));
  }, [casaId, pessoal]);

  useFocusEffect(carregar);

  if (!casa) return null;
  const pais: PaisFiscal = casa.pais ?? 'BR';
  const moeda: MoedaEstrangeira = casa.moeda ?? 'BRL';

  async function aplicar(acao: () => Promise<unknown>) {
    setSalvando(true);
    try {
      await acao();
      await recarregar();
      carregar();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  function escolherPais(novo: PaisFiscal) {
    if (!casa || novo === pais || salvando) return;
    confirmar(
      {
        titulo: `Trocar o país para ${ROTULO_PAIS[novo]}?`,
        mensagem: 'As marcações de dedutível feitas nesta casa serão desfeitas, porque cada país tem as suas naturezas.',
        textoConfirmar: 'Trocar',
      },
      () => aplicar(() => definirPaisDaCasa(casa.id, novo))
    );
  }

  function escolherMoeda(nova: MoedaEstrangeira) {
    if (!casa || nova === moeda || salvando) return;
    const sugerida = moedaSugeridaPeloPais(pais);
    confirmar(
      {
        titulo: `Trocar a moeda para ${nova}?`,
        mensagem:
          'Só é possível enquanto a casa não tem nenhuma despesa, receita ou contrato. Depois do primeiro lançamento, a moeda fica fixa.' +
          (sugerida && sugerida !== nova ? ` O país escolhido sugere ${sugerida}.` : ''),
        textoConfirmar: 'Trocar',
      },
      () => aplicar(() => definirMoedaDaCasa(casa.id, nova))
    );
  }

  return (
    <EscolhaPaisEMoeda
      pais={pais}
      moeda={moeda}
      onEscolherPais={escolherPais}
      onEscolherMoeda={escolherMoeda}
      podeEditar={podeEditar}
      salvando={salvando}
      ajudaDaMoeda="Só muda antes do primeiro lançamento."
    />
  );
}
