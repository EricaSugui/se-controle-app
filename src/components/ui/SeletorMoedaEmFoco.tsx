import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useMoedaEmFoco } from '@/src/context/MoedasContext';
import { simboloDaMoeda } from '@/src/utils/moeda';
import { cores, raio } from '@/src/theme/tokens';

/**
 * Telas que juntam várias casas mostram uma moeda de cada vez (nenhuma soma
 * mistura moedas). Só aparece quando a pessoa tem casas em mais de uma moeda.
 */
export function SeletorMoedaEmFoco() {
  const { moedaEmFoco, moedasDasCasas, escolherMoedaEmFoco, temVariasMoedas } = useMoedaEmFoco();
  if (!temVariasMoedas) return null;
  return (
    <View style={styles.linha}>
      <Text style={styles.rotulo}>Moeda</Text>
      {moedasDasCasas.map((m) => (
        <Pressable key={m} style={[styles.chip, m === moedaEmFoco && styles.chipAtivo]} onPress={() => escolherMoedaEmFoco(m)}>
          <Text style={[styles.chipTexto, m === moedaEmFoco && styles.chipTextoAtivo]}>{simboloDaMoeda(m)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  linha:          { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 6 },
  rotulo:         { fontSize: 12, color: cores.textoSuave },
  chip:           { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 4, paddingHorizontal: 12 },
  chipAtivo:      { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  chipTexto:      { fontSize: 13, color: cores.textoMedio },
  chipTextoAtivo: { color: cores.primaria, fontWeight: '600' },
});
