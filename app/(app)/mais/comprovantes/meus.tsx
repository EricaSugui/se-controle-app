import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ComprovanteLinha } from '@/src/components/domain/ComprovanteLinha';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { baixarMeusComprovantes, getMeusComprovantes } from '@/src/services/api/comprovantes';
import { salvarArquivoRelatorio } from '@/src/utils/arquivoRelatorio';
import { agruparPorCasa, legendaDaDespesa } from '@/src/utils/comprovantes';
import { notificar } from '@/src/utils/confirmar';
import { cores, raio } from '@/src/theme/tokens';
import type { Comprovante } from '@/src/types';

// Tudo o que a pessoa enviou, de todas as casas, inclusive de onde saiu: o
// comprovante é de quem enviou (se-controle-workspace, docs/planos/comprovantes.md).

export default function MeusComprovantesScreen() {
  const [lista, setLista] = useState<Comprovante[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [baixando, setBaixando] = useState<number | 'tudo' | null>(null);

  const carregar = useCallback(() => {
    setErro(null);
    getMeusComprovantes()
      .then(setLista)
      .catch((e: Error) => setErro(e.message));
  }, []);

  useFocusEffect(carregar);

  async function baixar(casaId?: number) {
    if (baixando !== null) return;
    setBaixando(casaId ?? 'tudo');
    try {
      await salvarArquivoRelatorio(await baixarMeusComprovantes(casaId), 'zip', 'application/zip', 'meus-comprovantes');
    } catch (e: unknown) {
      notificar('Não foi possível gerar o pacote', (e as Error).message);
    } finally {
      setBaixando(null);
    }
  }

  if (erro) {
    return (
      <View style={styles.centro}>
        <EmptyState titulo="Não foi possível carregar" descricao={erro} />
        <Pressable onPress={carregar} accessibilityRole="button">
          <Text style={styles.link}>Tentar novamente</Text>
        </Pressable>
      </View>
    );
  }
  if (lista === null) return <View style={styles.centro}><ActivityIndicator size="large" /></View>;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.intro}>
        Tudo o que você enviou, em todas as casas. O comprovante é seu: mesmo saindo de uma casa, você pode ver, baixar e apagar.
      </Text>
      {lista.length === 0 ? (
        <Text style={styles.vazio}>Você ainda não enviou comprovantes.</Text>
      ) : (
        <Pressable style={styles.botao} onPress={() => baixar()} disabled={baixando !== null} accessibilityRole="button">
          <Text style={styles.botaoTexto}>{baixando === 'tudo' ? 'Gerando pacote...' : 'Baixar tudo (ZIP)'}</Text>
        </Pressable>
      )}

      {agruparPorCasa(lista).map((casa) => (
        <View key={casa.casaId} style={styles.casa}>
          <View style={styles.cabecalho}>
            <Text style={styles.nome}>{casa.nome}{casa.souMembro ? '' : ' (você saiu)'}</Text>
            <Pressable onPress={() => baixar(casa.casaId)} disabled={baixando !== null} accessibilityRole="button">
              <Text style={styles.link}>{baixando === casa.casaId ? 'Gerando...' : 'Baixar desta casa'}</Text>
            </Pressable>
          </View>
          {casa.comprovantes.map((c) => (
            <View key={c.id} style={styles.item}>
              <Text style={styles.legenda}>
                {[c.despesa_data ? legendaDaDespesa(c) : null, c.ativo ? null : 'Arquivado', `Enviado em ${new Date(c.created_at).toLocaleDateString('pt-BR')}`]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              <ComprovanteLinha comprovante={c} arquivado={!c.ativo} aoMudar={carregar} />
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:  { padding: 24, gap: 14 },
  centro:     { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  intro:      { fontSize: 14, color: cores.textoMedio },
  vazio:      { fontSize: 14, color: cores.textoSuave },
  botao:      { borderWidth: 1, borderColor: cores.primaria, borderRadius: raio.md, paddingVertical: 10, paddingHorizontal: 16, alignSelf: 'flex-start' },
  botaoTexto: { color: cores.primaria, fontWeight: '600', fontSize: 14 },
  casa:       { gap: 10 },
  cabecalho:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 8 },
  nome:       { fontSize: 16, fontWeight: '700', color: cores.textoForte, flexShrink: 1 },
  link:       { fontSize: 14, color: cores.primaria, fontWeight: '600' },
  item:       { gap: 4 },
  legenda:    { fontSize: 13, color: cores.textoMedio },
});
