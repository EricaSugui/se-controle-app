import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { podeFotografar } from '@/src/components/ui/escolherArquivo';
import { cores, raio } from '@/src/theme/tokens';

type Props = {
  enviando: boolean;
  onAnexar: (capturar: boolean) => void;
};

/**
 * "Anexar arquivo" e "Tirar foto". No app Android, por enquanto, a foto é
 * tirada pela câmera do aparelho e depois anexada.
 */
export function BotoesAnexarComprovante({ enviando, onAnexar }: Props) {
  return (
    <View style={styles.linha}>
      <Pressable style={[styles.botao, enviando && styles.desabilitado]} onPress={() => onAnexar(false)} disabled={enviando}>
        {enviando ? <ActivityIndicator size="small" color={cores.primaria} /> : <Text style={styles.texto}>Anexar arquivo</Text>}
      </Pressable>
      {podeFotografar ? (
        <Pressable style={[styles.botao, enviando && styles.desabilitado]} onPress={() => onAnexar(true)} disabled={enviando}>
          <Text style={styles.texto}>Tirar foto</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  linha:        { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  botao:        { borderWidth: 1, borderColor: cores.primaria, borderRadius: raio.md, paddingVertical: 10, paddingHorizontal: 16, minWidth: 130, alignItems: 'center' },
  desabilitado: { opacity: 0.5 },
  texto:        { color: cores.primaria, fontWeight: '600', fontSize: 14 },
});
