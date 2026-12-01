import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { createCasa } from '@/src/services/api/casas';
import { EscolhaPaisEMoeda } from '@/src/components/domain/EscolhaPaisEMoeda';
import { useAuth } from '@/src/context/AuthContext';
import { useMoedas } from '@/src/context/MoedasContext';
import { moedaSugeridaPeloPais } from '@/src/utils/moeda';
import type { MoedaEstrangeira, PaisFiscal } from '@/src/types';
import { notificar } from '@/src/utils/confirmar';

export default function NovaCasaScreen() {
  const { user } = useAuth();
  const { recarregar } = useMoedas();
  const [nome, setNome] = useState('');
  const [pais, setPais] = useState<PaisFiscal>('BR');
  const [moeda, setMoeda] = useState<MoedaEstrangeira>('BRL');
  const [salvando, setSalvando] = useState(false);

  // A tela fica montada entre navegações — sem o reset, reabrir "+ Nova
  // casa" mostraria o que foi digitado na última vez.
  useFocusEffect(
    useCallback(() => {
      setNome('');
      setPais('BR');
      setMoeda('BRL');
    }, [])
  );

  async function salvar() {
    const nomeTrimmed = nome.trim();
    if (!nomeTrimmed || !user) return;

    setSalvando(true);
    try {
      await createCasa(nomeTrimmed, { moeda, pais });
      await recarregar();
      router.back();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Nome da casa</Text>
      <TextInput
        style={styles.input}
        value={nome}
        onChangeText={setNome}
        placeholder="Ex: Minha Casa"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={salvar}
      />
      <EscolhaPaisEMoeda
        pais={pais}
        moeda={moeda}
        onEscolherPais={(novo) => {
          setPais(novo);
          // o país sugere a moeda; a pessoa pode trocar ("várias" não sugere nada)
          const sugerida = moedaSugeridaPeloPais(novo);
          if (sugerida) setMoeda(sugerida);
        }}
        onEscolherMoeda={setMoeda}
        ajudaDaMoeda="Depois do primeiro lançamento, a moeda não muda mais."
      />
      <Pressable
        style={[styles.botao, (!nome.trim() || salvando) && styles.botaoDesabilitado]}
        onPress={salvar}
        disabled={!nome.trim() || salvando}
      >
        {salvando
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.botaoTexto}>Salvar</Text>
        }
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container:         { flex: 1, padding: 24, gap: 12 },
  label:             { fontSize: 14, color: '#555' },
  input:             { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, fontSize: 16 },
  botao:             { backgroundColor: '#1565c0', borderRadius: 8, padding: 14, alignItems: 'center', marginTop: 8 },
  botaoDesabilitado: { opacity: 0.5 },
  botaoTexto:        { color: '#fff', fontWeight: '600', fontSize: 15 },
});
