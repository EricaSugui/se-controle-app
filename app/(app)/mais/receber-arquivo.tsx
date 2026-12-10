import { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import {
  destinoProvavel,
  esquecerRecebido,
  guardarRecebido,
  nomeDoRecebido,
  useArquivoRecebido,
  type ArquivoRecebido,
  type DestinoDoRecebido,
} from '@/src/utils/arquivoRecebido';
import { cores, raio } from '@/src/theme/tokens';

// "Compartilhar para o Tenência": o Android abre o app em secontrolern://expo-sharing
// (app/+native-intent.tsx traz para cá). A pessoa diz o que é o arquivo e segue
// para a tela de sempre, com o arquivo já escolhido.

async function lerCompartilhado(): Promise<ArquivoRecebido | 'nao_arquivo' | null> {
  const recebidos = await Sharing.getResolvedSharedPayloadsAsync();
  Sharing.clearSharedPayloads();
  if (recebidos.length === 0) return null;
  const r = recebidos[0];
  if (!r.contentUri || r.contentType === 'website' || r.contentType === 'text') return 'nao_arquivo';
  return {
    uri: r.contentUri,
    nome: nomeDoRecebido(r.originalName, r.contentUri),
    tipo: r.contentMimeType ?? r.mimeType ?? null,
    tamanho: r.contentSize,
  };
}

export default function ReceberArquivoScreen() {
  const arquivo = useArquivoRecebido();
  const [lendo, setLendo] = useState(Platform.OS === 'android');
  const [erro, setErro] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      let ativo = true;
      setLendo(true);
      lerCompartilhado()
        .then((lido) => {
          if (!ativo) return;
          if (lido === 'nao_arquivo') setErro('O Tenência recebe arquivos (extrato, fatura ou comprovante), não texto nem link.');
          else if (lido) {
            setErro(null);
            guardarRecebido(lido);
          }
        })
        .catch(() => ativo && setErro('Não foi possível abrir o arquivo compartilhado. Tente de novo pelo app de origem.'))
        .finally(() => ativo && setLendo(false));
      return () => {
        ativo = false;
      };
    }, [])
  );

  function seguir(destino: DestinoDoRecebido) {
    router.replace(destino === 'extrato' ? '/(app)/mais/importar-extrato' : '/(app)/mais/comprovantes');
  }

  function desistir() {
    esquecerRecebido();
    router.replace('/(app)/mais');
  }

  if (lendo) return <ActivityIndicator size="large" style={styles.carregando} />;

  if (!arquivo) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.texto}>
          {erro ??
            (Platform.OS === 'android'
              ? 'Nenhum arquivo recebido. No app do banco, do e-mail ou do WhatsApp, toque em Compartilhar e escolha o Tenência.'
              : 'Receber arquivo pelo menu de compartilhar só funciona no app Android.')}
        </Text>
        <Pressable style={styles.secundario} onPress={() => router.replace('/(app)/mais')}>
          <Text style={styles.secundarioTexto}>Voltar</Text>
        </Pressable>
      </ScrollView>
    );
  }

  const provavel = destinoProvavel(arquivo);
  const opcoes: { destino: DestinoDoRecebido; titulo: string; ajuda: string }[] = [
    { destino: 'extrato', titulo: 'Extrato ou fatura', ajuda: 'Importar e revisar os movimentos de uma conta ou cartão.' },
    { destino: 'comprovante', titulo: 'Comprovante', ajuda: 'Guardar a nota ou o recibo na caixa de entrada de uma casa.' },
  ];
  if (provavel === 'comprovante') opcoes.reverse();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.rotulo}>Arquivo recebido</Text>
      <Text style={styles.nome}>{arquivo.nome}</Text>
      <Text style={styles.texto}>O que é este arquivo?</Text>
      {opcoes.map((o) => (
        <Pressable key={o.destino} style={[styles.opcao, provavel === o.destino && styles.opcaoProvavel]} onPress={() => seguir(o.destino)}>
          <Text style={styles.opcaoTitulo}>{o.titulo}</Text>
          <Text style={styles.ajuda}>{o.ajuda}</Text>
        </Pressable>
      ))}
      <Pressable style={styles.secundario} onPress={desistir}>
        <Text style={styles.secundarioTexto}>Não usar este arquivo</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  carregando:      { marginTop: 40 },
  container:       { padding: 24, gap: 10 },
  rotulo:          { fontSize: 13, color: cores.textoMedio },
  nome:            { fontSize: 17, fontWeight: '600' },
  texto:           { fontSize: 15, marginTop: 8 },
  opcao:           { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 16, gap: 4 },
  opcaoProvavel:   { borderColor: cores.primaria, borderWidth: 2 },
  opcaoTitulo:     { fontSize: 16, fontWeight: '600' },
  ajuda:           { fontSize: 13, color: cores.textoMedio },
  secundario:      { padding: 14, alignItems: 'center', marginTop: 8 },
  secundarioTexto: { color: cores.primaria, fontWeight: '600' },
});
