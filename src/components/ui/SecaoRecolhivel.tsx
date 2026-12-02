import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cores, raio } from '@/src/theme/tokens';
import type { SeloDePendencia } from '@/src/utils/comprovantes';

type Props = {
  titulo: string;
  aberta: boolean;
  onAlternar: () => void;
  /** false: título fixo e conteúdo sempre à vista (a tela larga). */
  recolhivel?: boolean;
  /** Pendências, ao lado do título (aparecem com a seção fechada também). */
  selos?: SeloDePendencia[];
  children: React.ReactNode;
};

/** Título que abre e fecha o conteúdo ao toque. O espaço entre os itens é o da tela que a usa. */
export function SecaoRecolhivel({ titulo, aberta, onAlternar, recolhivel = true, selos = [], children }: Props) {
  const cabecalho = (texto: string) => (
    <View style={styles.cabecalho}>
      <Text style={styles.titulo}>{texto}</Text>
      {selos.map((s) => (
        <Text key={s.texto} style={[styles.selo, s.tom === 'atencao' ? styles.seloAtencao : styles.seloNeutro]}>{s.texto}</Text>
      ))}
    </View>
  );

  if (!recolhivel) {
    return (
      <>
        {cabecalho(titulo)}
        {children}
      </>
    );
  }
  return (
    <>
      <Pressable onPress={onAlternar} accessibilityRole="button" accessibilityState={{ expanded: aberta }} style={styles.toque}>
        {cabecalho(`${aberta ? '▾' : '▸'} ${titulo}`)}
      </Pressable>
      {aberta ? children : null}
    </>
  );
}

const styles = StyleSheet.create({
  toque:       { paddingVertical: 4 },
  cabecalho:   { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 8 },
  titulo:      { fontSize: 14, fontWeight: '600', color: cores.textoMedio, textTransform: 'uppercase', letterSpacing: 0.5 },
  selo:        { fontSize: 12, fontWeight: '600', borderRadius: raio.md, paddingVertical: 2, paddingHorizontal: 8 },
  seloNeutro:  { color: cores.textoMedio, backgroundColor: cores.bordaSuave },
  seloAtencao: { color: cores.alerta, backgroundColor: cores.alertaSuave },
});
