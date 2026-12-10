import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { getManutencao } from '@/src/services/api/manutencao';
import { cores } from '@/src/theme/tokens';
import { definirManutencao, lerManutencao, ouvirManutencao, TEXTO_PADRAO } from '@/src/utils/manutencao';

// de minuto em minuto durante a manutenção, para a faixa sumir sozinha quando acabar
const INTERVALO_MS = 60_000;

/**
 * Faixa "em manutenção": dá para consultar, não para lançar. Confere ao abrir e ao voltar o foco; uma gravação
 * recusada também a liga (client.ts). Falha na consulta não muda nada. Plano: se-controle-workspace,
 * docs/planos/manutencao-parcial.md.
 */
export function AvisoDeManutencao() {
  const estado = useSyncExternalStore(ouvirManutencao, lerManutencao, lerManutencao);

  useEffect(() => {
    const conferir = () => {
      getManutencao()
        .then((m) => definirManutencao({ ativa: m.ativa === true, mensagem: m.mensagem ?? null }))
        .catch(() => {});
    };
    conferir();
    if (Platform.OS === 'web') {
      if (typeof document === 'undefined') return;
      const aoVoltar = () => document.visibilityState === 'visible' && conferir();
      document.addEventListener('visibilitychange', aoVoltar);
      return () => document.removeEventListener('visibilitychange', aoVoltar);
    }
    const ouvinte = AppState.addEventListener('change', (e) => e === 'active' && conferir());
    return () => ouvinte.remove();
  }, []);

  useEffect(() => {
    if (!estado.ativa) return;
    const id = setInterval(() => {
      getManutencao()
        .then((m) => definirManutencao({ ativa: m.ativa === true, mensagem: m.mensagem ?? null }))
        .catch(() => {});
    }, INTERVALO_MS);
    return () => clearInterval(id);
  }, [estado.ativa]);

  if (!estado.ativa) return null;
  return (
    <View style={styles.faixa} accessibilityRole="alert">
      <Text style={styles.texto}>{estado.mensagem || TEXTO_PADRAO}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  faixa: { backgroundColor: cores.alertaSuave, paddingVertical: 8, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: cores.alerta },
  texto: { color: cores.textoForte, fontSize: 13 },
});
