import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Sheet } from '@/src/components/ui/Sheet';
import { useBreakpoint } from '@/src/hooks/useBreakpoint';
import { cores, raio } from '@/src/theme/tokens';

export type OpcaoDaLista = { id: number | null; rotulo: string };

type Props = {
  opcoes: OpcaoDaLista[];
  valor: number | null;
  onChange: (id: number | null) => void;
  /** Título da janela de escolha. */
  titulo: string;
  /** Texto pequeno antes do valor, dentro do campo (ex.: "Casa"). Em formulários, o rótulo já está acima: omita. */
  rotulo?: string;
  placeholder?: string;
};

/**
 * Escolha em lista suspensa: um campo com a opção atual e a seta ▾; o toque abre a
 * lista (de baixo para cima no celular, num cartão no computador), com a atual
 * marcada com ✓. Substitui as fileiras de botões, que enchiam a tela quando havia
 * muitas casas ou pessoas.
 */
export function SeletorDeLista({ opcoes, valor, onChange, titulo, rotulo, placeholder = 'Escolher' }: Props) {
  const { compacto } = useBreakpoint();
  const [aberto, setAberto] = useState(false);
  const atual = opcoes.find((o) => o.id === valor);

  return (
    <>
      <Pressable
        style={[styles.campo, !compacto && styles.campoLargo]}
        onPress={() => setAberto(true)}
        accessibilityRole="button"
        accessibilityLabel={titulo}
      >
        {rotulo ? <Text style={styles.rotulo}>{rotulo}</Text> : null}
        <Text style={[styles.valor, !atual && styles.placeholder]} numberOfLines={1}>{atual ? atual.rotulo : placeholder}</Text>
        <MaterialCommunityIcons name="chevron-down" size={20} color={cores.textoMedio} />
      </Pressable>

      <Sheet visivel={aberto} titulo={titulo} onFechar={() => setAberto(false)}>
        <ScrollView>
          {opcoes.map((o) => {
            const ativa = o.id === valor;
            return (
              <Pressable
                key={String(o.id)}
                style={styles.opcao}
                onPress={() => {
                  setAberto(false);
                  onChange(o.id);
                }}
              >
                <Text style={[styles.opcaoTexto, ativa && styles.opcaoTextoAtiva]}>{o.rotulo}</Text>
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
  campo:           { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: cores.fundo },
  campoLargo:      { alignSelf: 'flex-start', minWidth: 320, maxWidth: 480 },
  rotulo:          { fontSize: 12, color: cores.textoSuave },
  valor:           { flex: 1, fontSize: 15, fontWeight: '600', color: cores.textoForte },
  placeholder:     { fontWeight: '400', color: cores.textoSuave },
  opcao:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: cores.bordaSuave },
  opcaoTexto:      { fontSize: 15, color: cores.textoMedio },
  opcaoTextoAtiva: { color: cores.primaria, fontWeight: '600' },
});
