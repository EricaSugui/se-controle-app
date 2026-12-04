import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ComprasParaEstorno } from '@/src/components/domain/ComprasParaEstorno';
import { deleteCompra, identificarEstorno } from '@/src/services/api/compras';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { cores, raio } from '@/src/theme/tokens';
import type { Compra, DecisaoMovimentoInput, Parcela } from '@/src/types';

type Props = {
  compra: Compra;
  parcelas: Parcela[];
  moeda: string;
  onExcluido: () => void;
  /** Ligou a uma compra: quem usa recarrega. */
  onMudou: () => void;
  children?: ReactNode;
};

// Um estorno não se edita: mostra o que voltou, leva à despesa estornada (ou
// pergunta qual é, se ficou a identificar) e permite excluir.
export function EstornoSalvo({ compra, parcelas, moeda, onExcluido, onMudou, children }: Props) {
  const [escolhendo, setEscolhendo] = useState(false);
  const [escolha, setEscolha] = useState<DecisaoMovimentoInput | null>(null);
  const [gravando, setGravando] = useState(false);
  const originalId = compra.estorno_de_id;
  const compraEscolhida = escolha && 'estorno_de' in escolha ? escolha.estorno_de : null;
  const total = Math.abs(Number(compra.valor_parcela) * compra.total_parcelas);

  async function ligar() {
    if (compraEscolhida == null) return;
    setGravando(true);
    try {
      await identificarEstorno(compra.id, compraEscolhida);
      setEscolhendo(false);
      onMudou();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setGravando(false);
    }
  }

  function excluir() {
    confirmar({ titulo: 'Excluir estorno', mensagem: 'Excluir este estorno?', textoConfirmar: 'Excluir' }, () => {
      deleteCompra(compra.id)
        .then(onExcluido)
        .catch((e: Error) => notificar('Erro', e.message));
    });
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.secaoTitulo}>{originalId == null ? 'Estorno a identificar' : 'Estorno'}</Text>
      <View style={styles.cartao}>
        <Text style={styles.texto}>{compra.descricao || 'Estorno'}</Text>
        <Text style={styles.texto}>
          {`${formatCurrency(total, moeda)} voltou em ${formatDate(compra.data)}`}
          {compra.cartao_conta_nome ? ` · ${compra.cartao_conta_nome}` : ''}
        </Text>
        {parcelas.map((p) => (
          <Text key={p.id} style={styles.detalhe}>
            {[
              parcelas.length > 1 && `${formatCurrency(p.valor, moeda)} em ${formatDate(p.data_caixa)}`,
              p.fatura_mes_referencia && `Fatura ${p.fatura_mes_referencia}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        ))}
        <Text style={styles.detalhe}>
          Competência {compra.competencia}
          {compra.categoria_nome ? ` · ${compra.categoria_nome}` : ''}
        </Text>
      </View>

      {originalId != null && (
        <Pressable onPress={() => router.push({ pathname: '/(app)/despesas/[id]', params: { id: originalId } })}>
          <Text style={styles.link}>Ver a despesa estornada</Text>
        </Pressable>
      )}

      {originalId == null && compra.pode_editar && !escolhendo && (
        <Pressable style={styles.botaoContorno} onPress={() => setEscolhendo(true)}>
          <Text style={styles.botaoContornoTexto}>Dizer de qual compra</Text>
        </Pressable>
      )}

      {escolhendo && (
        <View style={styles.bloco}>
          <ComprasParaEstorno de={{ estornoId: compra.id }} onEscolher={setEscolha} />
          <Text style={styles.ajuda}>O estorno passa a ter a casa, a categoria e a divisão da compra escolhida.</Text>
          <Pressable
            style={[styles.botao, (compraEscolhida == null || gravando) && styles.desabilitado]}
            onPress={ligar}
            disabled={compraEscolhida == null || gravando}
          >
            {gravando ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={styles.botaoTexto}>Ligar a esta compra</Text>}
          </Pressable>
          <Pressable
            onPress={() => {
              setEscolha(null);
              setEscolhendo(false);
            }}
          >
            <Text style={styles.link}>Cancelar</Text>
          </Pressable>
        </View>
      )}

      {children}

      <Text style={styles.ajuda}>Um estorno não se edita. Se algo está errado, exclua e registre de novo.</Text>
      {compra.pode_editar && (
        <Pressable style={styles.botaoExcluir} onPress={excluir}>
          <Text style={styles.botaoExcluirTexto}>Excluir estorno</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:          { padding: 24, gap: 12 },
  secaoTitulo:        { fontSize: 14, fontWeight: '600', color: cores.textoMedio, textTransform: 'uppercase', letterSpacing: 0.5 },
  cartao:             { backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 12, gap: 2 },
  texto:              { fontSize: 14, color: cores.textoForte },
  detalhe:            { fontSize: 12, color: cores.textoSuave },
  link:               { color: cores.primaria, fontSize: 14 },
  ajuda:              { fontSize: 13, color: cores.textoSuave },
  bloco:              { gap: 8 },
  botao:              { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center' },
  botaoTexto:         { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
  botaoContorno:      { borderWidth: 1, borderColor: cores.primaria, borderRadius: raio.md, padding: 12, alignItems: 'center' },
  botaoContornoTexto: { color: cores.primaria, fontWeight: '600', fontSize: 14 },
  botaoExcluir:       { borderWidth: 1, borderColor: cores.negativo, borderRadius: raio.md, padding: 14, alignItems: 'center' },
  botaoExcluirTexto:  { color: cores.negativo, fontWeight: '600', fontSize: 15 },
  desabilitado:       { opacity: 0.5 },
});
