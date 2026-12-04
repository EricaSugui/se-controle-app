import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Sheet } from '@/src/components/ui/Sheet';
import { cores, raio } from '@/src/theme/tokens';

type Props = {
  /** O que aparece ao lado do ícone, ex.: "Quando usar?". */
  rotulo: string;
  titulo: string;
  /** Um parágrafo por item. */
  paragrafos: string[];
};

// Explicação que só aparece quando a pessoa pede: ícone ⓘ que abre no toque
// (celular não tem passar o mouse) e no clique. Para o que precisa estar
// sempre à vista, ContextualHelp.
export function Dica({ rotulo, titulo, paragrafos }: Props) {
  const [aberta, setAberta] = useState(false);

  return (
    <>
      <Pressable style={styles.gatilho} onPress={() => setAberta(true)} hitSlop={8} accessibilityRole="button" accessibilityHint="Abre a explicação">
        <MaterialCommunityIcons name="information-outline" size={16} color={cores.primaria} />
        <Text style={styles.rotulo}>{rotulo}</Text>
      </Pressable>

      <Sheet visivel={aberta} titulo={titulo} onFechar={() => setAberta(false)}>
        <ScrollView contentContainerStyle={styles.conteudo}>
          {paragrafos.map((p) => (
            <Text key={p} style={styles.texto}>{p}</Text>
          ))}
          <Pressable style={styles.botao} onPress={() => setAberta(false)}>
            <Text style={styles.botaoTexto}>Entendi</Text>
          </Pressable>
        </ScrollView>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  gatilho:    { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4 },
  rotulo:     { color: cores.primaria, fontSize: 13 },
  conteudo:   { gap: 12, paddingBottom: 8 },
  texto:      { fontSize: 14, lineHeight: 20, color: cores.textoForte },
  botao:      { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 12, alignItems: 'center' },
  botaoTexto: { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
});
