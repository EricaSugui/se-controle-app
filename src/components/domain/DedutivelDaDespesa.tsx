import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MarcacaoFiscal, type MarcacaoAtual } from '@/src/components/domain/MarcacaoFiscal';
import { useNaturezasFiscais } from '@/src/hooks/useNaturezasFiscais';
import { decidirConjuntoFiscal, decidirDespesaFiscal } from '@/src/services/api/fiscal';
import { notificar } from '@/src/utils/confirmar';
import { cores } from '@/src/theme/tokens';
import type { MembroCasa } from '@/src/types';

type Props = {
  compraId: number;
  casaId: number;
  categoriaId: number | null;
  inicial: MarcacaoAtual;
  membros: MembroCasa[];
  /** Compra paga por mais de um meio: a decisão vale para todas as partes. */
  grupoId?: string | null;
};

/**
 * "Imposto de renda" na despesa: dedutível ou não, a natureza e para quem foi.
 * Vale na hora (não depende do Salvar da despesa, que recria as parcelas). A
 * seção some se o país da casa ainda não tem naturezas fiscais.
 */
export function DedutivelDaDespesa({ compraId, casaId, categoriaId, inicial, membros, grupoId = null }: Props) {
  const catalogo = useNaturezasFiscais(casaId);
  const [atual, setAtual] = useState<MarcacaoAtual>(inicial);
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);

  useEffect(() => {
    setAtual(inicial);
    setSalvo(false);
  }, [compraId, inicial.fiscal_status, inicial.natureza_fiscal_id, inicial.beneficiario_id]);

  if (!catalogo || catalogo.naturezas.length === 0) return null;

  async function salvar(decisao: MarcacaoAtual) {
    setSalvando(true);
    setSalvo(false);
    try {
      const gravada = grupoId ? await decidirConjuntoFiscal(grupoId, decisao) : await decidirDespesaFiscal(compraId, decisao);
      setAtual({ fiscal_status: gravada.fiscal_status, natureza_fiscal_id: gravada.natureza_fiscal_id, beneficiario_id: gravada.beneficiario_id });
      setSalvo(true);
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <View style={styles.secao}>
      <Text style={styles.titulo}>Imposto de renda</Text>
      <Text style={styles.ajuda}>A categoria só sugere; aqui você decide se esta despesa entra como dedutível.</Text>
      <MarcacaoFiscal naturezas={catalogo.naturezas} membros={membros} categoriaId={categoriaId} atual={atual} salvando={salvando} onSalvar={salvar} />
      {salvo && <Text style={styles.salvo}>Salvo.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  secao:  { gap: 8, marginTop: 16 },
  titulo: { fontSize: 14, fontWeight: '600', color: cores.textoMedio, textTransform: 'uppercase', letterSpacing: 0.5 },
  ajuda:  { fontSize: 12, color: cores.textoSuave },
  salvo:  { fontSize: 13, color: cores.positivo },
});
