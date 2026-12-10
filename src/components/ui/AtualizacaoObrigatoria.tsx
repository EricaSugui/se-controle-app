import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Obrigatoria } from '@/src/hooks/useAtualizacaoObrigatoria';
import { cores, raio } from '@/src/theme/tokens';
import { notificar } from '@/src/utils/confirmar';

/** Toma o lugar do app inteiro quando a versão aberta ficou abaixo da mínima: nada é gravado por ela. */
export function AtualizacaoObrigatoria({ obrigatoria }: { obrigatoria: Obrigatoria }) {
  function atualizar() {
    if (obrigatoria.tipo === 'web') {
      window.location.reload();
      return;
    }
    Linking.openURL(obrigatoria.url).catch(() => notificar('Erro', 'Não foi possível abrir o endereço da atualização.'));
  }

  return (
    <View style={styles.tela}>
      <View style={styles.cartao}>
        <Text style={styles.titulo}>Atualize o Tenência para continuar</Text>
        <Text style={styles.texto}>
          {obrigatoria.tipo === 'web'
            ? 'Esta página está com uma versão antiga, que não funciona mais. Atualizar recarrega a página; seus dados estão guardados.'
            : `Esta versão do app não funciona mais. Instale a ${obrigatoria.versao} para continuar; seus dados estão guardados.`}
        </Text>
        <Pressable style={styles.botao} onPress={atualizar} accessibilityRole="button">
          <Text style={styles.botaoTexto}>Atualizar</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela:       { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: cores.fundo },
  cartao:     { maxWidth: 420, width: '100%', gap: 12 },
  titulo:     { fontSize: 20, fontWeight: 'bold', color: cores.textoForte },
  texto:      { fontSize: 15, color: cores.textoMedio, lineHeight: 21 },
  botao:      { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center', marginTop: 8 },
  botaoTexto: { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
});
