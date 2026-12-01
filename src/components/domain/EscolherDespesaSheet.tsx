import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Sheet } from '@/src/components/ui/Sheet';
import { getCompras } from '@/src/services/api/compras';
import { competenciaAtual } from '@/src/utils/competencia';
import { deslocarCompetencia } from '@/src/utils/comprovantes';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { cores, raio } from '@/src/theme/tokens';
import type { Compra } from '@/src/types';
import { useMoedaDaCasa } from '@/src/context/MoedasContext';

type Props = {
  visivel: boolean;
  casaId: number;
  onEscolher: (compraId: number) => void;
  onFechar: () => void;
};

/** Escolher uma despesa da casa, mês a mês (para ligar um comprovante). */
export function EscolherDespesaSheet({ visivel, casaId, onEscolher, onFechar }: Props) {
  const moeda = useMoedaDaCasa(casaId);
  const [competencia, setCompetencia] = useState(competenciaAtual());
  const [compras, setCompras] = useState<Compra[] | null>(null);

  useEffect(() => {
    if (!visivel) return;
    let ativo = true;
    setCompras(null);
    getCompras(competencia)
      .then((lista) => ativo && setCompras(lista.filter((c) => c.casa_id === casaId)))
      .catch(() => ativo && setCompras([]));
    return () => {
      ativo = false;
    };
  }, [visivel, competencia, casaId]);

  return (
    <Sheet visivel={visivel} titulo="Ligar a qual despesa?" onFechar={onFechar}>
      <View style={styles.mes}>
        <Pressable onPress={() => setCompetencia((c) => deslocarCompetencia(c, -1))} accessibilityLabel="Mês anterior">
          <Text style={styles.seta}>‹</Text>
        </Pressable>
        <Text style={styles.mesTexto}>{competencia}</Text>
        <Pressable onPress={() => setCompetencia((c) => deslocarCompetencia(c, 1))} accessibilityLabel="Próximo mês">
          <Text style={styles.seta}>›</Text>
        </Pressable>
      </View>

      {compras == null ? (
        <ActivityIndicator style={styles.espaco} />
      ) : (
        <FlatList
          data={compras}
          keyExtractor={(c) => String(c.id)}
          ListEmptyComponent={<Text style={styles.vazio}>Nenhuma despesa neste mês.</Text>}
          renderItem={({ item }) => (
            <Pressable style={styles.linha} onPress={() => onEscolher(item.id)}>
              <View style={styles.textos}>
                <Text style={styles.titulo} numberOfLines={1}>{item.descricao || item.categoria_nome || 'Sem descrição'}</Text>
                <Text style={styles.detalhe}>{formatDate(item.data)}{item.categoria_nome ? ` · ${item.categoria_nome}` : ''}</Text>
              </View>
              <Text style={styles.valor}>{formatCurrency(item.valor_parcela * item.total_parcelas, moeda)}</Text>
            </Pressable>
          )}
        />
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  mes:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24, paddingVertical: 8 },
  seta:     { fontSize: 28, color: cores.primaria, paddingHorizontal: 12 },
  mesTexto: { fontSize: 16, fontWeight: '600', minWidth: 80, textAlign: 'center' },
  espaco:   { marginVertical: 24 },
  vazio:    { textAlign: 'center', color: cores.textoSuave, marginVertical: 24 },
  linha:    { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: raio.md, borderBottomWidth: 1, borderBottomColor: cores.bordaSuave },
  textos:   { flex: 1 },
  titulo:   { fontSize: 15, color: cores.textoForte },
  detalhe:  { fontSize: 12, color: cores.textoSuave, marginTop: 2 },
  valor:    { fontSize: 14, fontWeight: '600', color: cores.textoForte },
});
