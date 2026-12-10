import { useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { lerVersaoPublicada } from '@/src/services/versaoPublicada';
import { cores } from '@/src/theme/tokens';
import { notificar } from '@/src/utils/confirmar';
import { temVersaoNova, type VersaoPublicada } from '@/src/utils/versaoApp';
import { entradaCarregada, entradaDoHtml, webTemVersaoNova } from '@/src/utils/versaoWeb';

/**
 * Faixa "há uma versão nova". No Android compara com a versão publicada; na web compara o arquivo de entrada da
 * aba com o do index.html publicado (uma aba aberta desde antes da release segue com o código antigo e não
 * recarrega sozinha). Confere ao abrir e ao voltar o foco; falha na consulta não incomoda.
 */
export function AvisoDeVersao() {
  if (Platform.OS === 'web') return <AvisoDeVersaoWeb />;
  return <AvisoDeVersaoAndroid />;
}

function AvisoDeVersaoWeb() {
  const [nova, setNova] = useState(false);
  const [adiada, setAdiada] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const carregada = entradaCarregada(Array.from(document.scripts).map((s) => s.src));
    if (!carregada) return; // desenvolvimento: sem hash no nome
    let ativo = true;
    const conferir = () => {
      if (document.visibilityState === 'hidden') return;
      fetch('/', { cache: 'no-store' })
        .then((r) => (r.ok ? r.text() : ''))
        .then((html) => {
          if (ativo) setNova(webTemVersaoNova(carregada, entradaDoHtml(html)));
        })
        .catch(() => {});
    };
    conferir();
    document.addEventListener('visibilitychange', conferir);
    return () => {
      ativo = false;
      document.removeEventListener('visibilitychange', conferir);
    };
  }, []);

  if (!nova || adiada) return null;
  return (
    <View style={styles.faixa}>
      <Text style={styles.texto}>Há uma versão nova do Tenência.</Text>
      <View style={styles.acoes}>
        <Pressable onPress={() => setAdiada(true)} hitSlop={8} accessibilityRole="button">
          <Text style={styles.depois}>Agora não</Text>
        </Pressable>
        <Pressable style={styles.botao} onPress={() => window.location.reload()} accessibilityRole="button">
          <Text style={styles.textoBotao}>Atualizar</Text>
        </Pressable>
      </View>
    </View>
  );
}

function AvisoDeVersaoAndroid() {
  const [nova, setNova] = useState<VersaoPublicada | null>(null);
  // "Agora não" vale até o app ser fechado
  const [adiada, setAdiada] = useState<number | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const instalada = Constants.expoConfig?.android?.versionCode;
    let ativo = true;
    const conferir = () => {
      lerVersaoPublicada()
        .then((publicada) => {
          if (ativo) setNova(temVersaoNova(instalada, publicada) ? publicada : null);
        })
        .catch(() => {});
    };
    conferir();
    const ouvinte = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') conferir();
    });
    return () => {
      ativo = false;
      ouvinte.remove();
    };
  }, []);

  if (!nova || nova.versao_codigo === adiada) return null;

  return (
    <View style={styles.faixa}>
      <Text style={styles.texto}>Há uma versão nova do Tenência ({nova.versao}).</Text>
      <View style={styles.acoes}>
        <Pressable onPress={() => setAdiada(nova.versao_codigo)} hitSlop={8} accessibilityRole="button">
          <Text style={styles.depois}>Agora não</Text>
        </Pressable>
        <Pressable
          style={styles.botao}
          onPress={() => Linking.openURL(nova.url).catch(() => notificar('Erro', 'Não foi possível abrir o endereço da atualização.'))}
          accessibilityRole="button"
        >
          <Text style={styles.textoBotao}>Atualizar</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  faixa:      { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, backgroundColor: cores.primariaSuave, paddingVertical: 8, paddingHorizontal: 12 },
  texto:      { color: cores.textoForte, fontSize: 13, flexShrink: 1 },
  acoes:      { flexDirection: 'row', alignItems: 'center', gap: 14, marginLeft: 'auto' },
  depois:     { color: cores.textoMedio, fontSize: 13 },
  botao:      { backgroundColor: cores.primaria, borderRadius: 6, paddingVertical: 6, paddingHorizontal: 14 },
  textoBotao: { color: cores.textoInverso, fontSize: 13, fontWeight: '600' },
});
