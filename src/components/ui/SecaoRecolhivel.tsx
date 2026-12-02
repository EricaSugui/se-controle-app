import { Pressable, StyleSheet, Text } from 'react-native';
import { cores } from '@/src/theme/tokens';

type Props = {
  titulo: string;
  aberta: boolean;
  onAlternar: () => void;
  /** false: título fixo e conteúdo sempre à vista (a tela larga). */
  recolhivel?: boolean;
  children: React.ReactNode;
};

/** Título que abre e fecha o conteúdo ao toque. O espaço entre os itens é o da tela que a usa. */
export function SecaoRecolhivel({ titulo, aberta, onAlternar, recolhivel = true, children }: Props) {
  if (!recolhivel) {
    return (
      <>
        <Text style={styles.titulo}>{titulo}</Text>
        {children}
      </>
    );
  }
  return (
    <>
      <Pressable onPress={onAlternar} accessibilityRole="button" accessibilityState={{ expanded: aberta }} style={styles.toque}>
        <Text style={styles.titulo}>{aberta ? '▾' : '▸'} {titulo}</Text>
      </Pressable>
      {aberta ? children : null}
    </>
  );
}

const styles = StyleSheet.create({
  toque:  { paddingVertical: 4 },
  titulo: { fontSize: 14, fontWeight: '600', color: cores.textoMedio, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 8 },
});
