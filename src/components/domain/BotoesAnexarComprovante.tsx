import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { podeEscolherArquivo } from '@/src/components/ui/escolherArquivo';
import { cores, raio } from '@/src/theme/tokens';

type Props = {
  enviando: boolean;
  onAnexar: (capturar: boolean) => void;
};

/**
 * "Anexar arquivo" e "Tirar foto". O seletor de arquivos vem do navegador
 * (computador e PWA); no app Android ainda não há, e a câmera nativa fica
 * para a próxima versão do app.
 */
export function BotoesAnexarComprovante({ enviando, onAnexar }: Props) {
  if (!podeEscolherArquivo) {
    return (
      <Text style={styles.nota}>
        Anexar comprovante ainda não está disponível neste app. Use o Tenência no navegador do celular ou do computador.
      </Text>
    );
  }

  return (
    <View style={styles.linha}>
      <Pressable style={[styles.botao, enviando && styles.desabilitado]} onPress={() => onAnexar(false)} disabled={enviando}>
        {enviando ? <ActivityIndicator size="small" color={cores.primaria} /> : <Text style={styles.texto}>Anexar arquivo</Text>}
      </Pressable>
      <Pressable style={[styles.botao, enviando && styles.desabilitado]} onPress={() => onAnexar(true)} disabled={enviando}>
        <Text style={styles.texto}>Tirar foto</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  linha:        { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  botao:        { borderWidth: 1, borderColor: cores.primaria, borderRadius: raio.md, paddingVertical: 10, paddingHorizontal: 16, minWidth: 130, alignItems: 'center' },
  desabilitado: { opacity: 0.5 },
  texto:        { color: cores.primaria, fontWeight: '600', fontSize: 14 },
  nota:         { fontSize: 13, color: cores.textoSuave },
});
