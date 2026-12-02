import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { podeEscolherArquivo } from '@/src/components/ui/escolherArquivo';
import { notificar } from '@/src/utils/confirmar';
import { cores, raio } from '@/src/theme/tokens';

// endereço do Tenência no navegador, por ambiente; sem ele, fica só o aviso
const ENDERECO_WEB = process.env.EXPO_PUBLIC_WEB_URL;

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
      <View style={styles.semSeletor}>
        <Text style={styles.nota}>Para anexar ou fotografar uma nota, use o Tenência no navegador. O que você enviar aparece aqui.</Text>
        {ENDERECO_WEB ? (
          <Pressable
            style={[styles.botao, styles.abrir]}
            onPress={() => Linking.openURL(ENDERECO_WEB).catch(() => notificar('Erro', 'Não foi possível abrir o navegador.'))}
            accessibilityRole="link"
          >
            <Text style={styles.texto}>Abrir no navegador</Text>
          </Pressable>
        ) : null}
      </View>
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
  semSeletor:   { gap: 8 },
  abrir:        { alignSelf: 'flex-start' },
});
