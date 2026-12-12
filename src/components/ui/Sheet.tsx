import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useBreakpoint } from '@/src/hooks/useBreakpoint';
import { cores, raio } from '@/src/theme/tokens';

type Props = {
  visivel: boolean;
  titulo: string;
  onFechar: () => void;
  children: React.ReactNode;
};

// Casca de seleção compartilhada pelos selectors de categoria, forma de
// pagamento e cartão/conta.
//
// No celular é bottom sheet: sobe do rodapé, ao alcance do polegar. No
// desktop vira card centralizado — uma folha de 1200px subindo do pé da
// tela não corresponde a nada, e o alvo do mouse não tem nada a ver com
// onde o polegar alcança.
export function Sheet({ visivel, titulo, onFechar, children }: Props) {
  const { compacto } = useBreakpoint();
  const [pe, setPe] = useState(0);

  // No Safari do iPhone, o que é fixo na tela vai até o fim dela, por baixo da barra
  // flutuante do navegador, mas a página termina acima da barra. A folha sobe essa
  // diferença para terminar junto com a página; nos outros navegadores ela é zero.
  const medirPe = (e: LayoutChangeEvent) => {
    const pagina = typeof document !== 'undefined' ? document.documentElement.clientHeight : 0;
    setPe(pagina > 0 ? Math.max(0, Math.round(e.nativeEvent.layout.height - pagina)) : 0);
  };

  return (
    <Modal
      visible={visivel}
      transparent
      animationType={compacto ? 'slide' : 'fade'}
      onRequestClose={onFechar}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onFechar}
        onLayout={Platform.OS === 'web' ? medirPe : undefined}
      />

      <View style={compacto ? [styles.folha, pe > 0 && { bottom: pe }] : styles.card}>
        {/* O ✕ deixa claro como fechar: tocar fora também fecha, mas nem todo mundo sabe */}
        <View style={styles.cabecalho}>
          <Text style={styles.titulo}>{titulo}</Text>
          <Pressable
            onPress={onFechar}
            hitSlop={10}
            style={styles.fechar}
            accessibilityRole="button"
            accessibilityLabel="Fechar"
          >
            <Text style={styles.fecharTexto}>✕</Text>
          </Pressable>
        </View>
        {children}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: cores.overlay },

  folha: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '70%',
    backgroundColor: cores.fundo,
    borderTopLeftRadius: raio.lg,
    borderTopRightRadius: raio.lg,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 24,
  },

  card: {
    position: 'absolute',
    alignSelf: 'center',
    top: '12%',
    width: 520,
    maxHeight: '70%',
    backgroundColor: cores.fundo,
    borderRadius: raio.lg,
    padding: 20,
  },

  cabecalho:   { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 12 },
  titulo:      { flex: 1, fontSize: 16, fontWeight: '600' },
  fechar:      { padding: 4, marginTop: -4, marginRight: -4 },
  fecharTexto: { fontSize: 18, color: cores.textoSuave },
});
