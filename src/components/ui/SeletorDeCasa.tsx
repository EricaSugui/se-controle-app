import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Sheet } from '@/src/components/ui/Sheet';
import { useBreakpoint } from '@/src/hooks/useBreakpoint';
import { nomeCasa, ordenarCasas } from '@/src/utils/casas';
import { cores, raio } from '@/src/theme/tokens';
import type { CasaDashboard } from '@/src/types';

type Props = {
  casas: CasaDashboard[];
  valor: number | null;
  onChange: (casaId: number) => void;
};

/**
 * Escolha de casa. No computador, botões lado a lado (cabem). No celular, um
 * campo com a casa atual e a seta ▾: o toque abre a lista de baixo para cima,
 * para não encher a tela de botões.
 */
export function SeletorDeCasa({ casas, valor, onChange }: Props) {
  const { compacto } = useBreakpoint();
  const [aberto, setAberto] = useState(false);
  const ordenadas = ordenarCasas(casas);
  const atual = casas.find((c) => c.id === valor);

  if (!compacto) {
    return (
      <View style={styles.chips}>
        {ordenadas.map((c) => (
          <Pressable key={c.id} style={[styles.chip, valor === c.id && styles.chipAtivo]} onPress={() => onChange(c.id)}>
            <Text style={[styles.chipTexto, valor === c.id && styles.chipTextoAtivo]}>{nomeCasa(c)}</Text>
          </Pressable>
        ))}
      </View>
    );
  }

  return (
    <>
      <Pressable style={styles.campo} onPress={() => setAberto(true)} accessibilityRole="button" accessibilityLabel="Escolher a casa">
        <Text style={styles.rotulo}>Casa</Text>
        <Text style={styles.valor} numberOfLines={1}>{atual ? nomeCasa(atual) : 'Escolher'}</Text>
        <MaterialCommunityIcons name="chevron-down" size={20} color={cores.textoMedio} />
      </Pressable>

      <Sheet visivel={aberto} titulo="Escolher a casa" onFechar={() => setAberto(false)}>
        <ScrollView>
          {ordenadas.map((c) => {
            const ativa = valor === c.id;
            return (
              <Pressable
                key={c.id}
                style={styles.opcao}
                onPress={() => {
                  setAberto(false);
                  onChange(c.id);
                }}
              >
                <Text style={[styles.opcaoTexto, ativa && styles.opcaoTextoAtiva]}>{nomeCasa(c)}</Text>
                {ativa && <MaterialCommunityIcons name="check" size={20} color={cores.primaria} />}
              </Pressable>
            );
          })}
        </ScrollView>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  chips:          { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip:           { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 14 },
  chipAtivo:      { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  chipTexto:      { fontSize: 14, color: cores.textoMedio },
  chipTextoAtivo: { color: cores.primaria, fontWeight: '600' },

  campo:          { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: cores.fundo },
  rotulo:         { fontSize: 12, color: cores.textoSuave },
  valor:          { flex: 1, fontSize: 15, fontWeight: '600', color: cores.textoForte },

  opcao:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: cores.bordaSuave },
  opcaoTexto:     { fontSize: 15, color: cores.textoMedio },
  opcaoTextoAtiva:{ color: cores.primaria, fontWeight: '600' },
});
