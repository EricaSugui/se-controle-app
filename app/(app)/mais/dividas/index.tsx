import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, type Href } from 'expo-router';
import { getDividas, getJurosDoAno } from '@/src/services/api/dividas';
import { cores, raio } from '@/src/theme/tokens';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import type { Divida, JurosDoAno } from '@/src/types';

export default function DividasScreen() {
  const [dividas, setDividas] = useState<Divida[] | null>(null);
  const [juros, setJuros] = useState<JurosDoAno | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setErro(null);
      Promise.all([getDividas(), getJurosDoAno()])
        .then(([d, j]) => {
          setDividas(d);
          setJuros(j);
        })
        .catch((e: Error) => setErro(e.message));
    }, [])
  );

  if (erro) return <Text style={styles.erro}>{erro}</Text>;
  if (!dividas) return <ActivityIndicator size="large" style={styles.carregando} />;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {juros && dividas.length > 0 && (
        <View style={styles.resumo}>
          <Text style={styles.resumoRotulo}>Juros em {juros.ano}</Text>
          <Text style={styles.resumoValor}>{formatCurrency(juros.juros_do_ano)}</Text>
          <Text style={styles.ajuda}>
            {formatCurrency(juros.juros_pagos)} já pagos · {formatCurrency(juros.juros_a_pagar)} ainda a pagar
          </Text>
        </View>
      )}

      {dividas.length === 0 && (
        <Text style={styles.ajuda}>
          Nenhuma dívida cadastrada. Cadastre um consignado para ver quanto falta pagar e quanto vai de juros.
        </Text>
      )}

      {dividas.map((d) => (
        <Pressable key={d.id} style={styles.card} onPress={() => router.push(`/(app)/mais/dividas/${d.id}` as Href)}>
          <Text style={styles.cardTitulo}>{d.descricao}</Text>
          <Text style={styles.saldo}>Falta pagar {formatCurrency(d.saldo_devedor)}</Text>
          <Text style={styles.ajuda}>
            {d.parcelas_pagas} de {d.quantidade_parcelas} parcelas pagas
            {d.proximo_vencimento ? ` · próxima em ${formatDate(d.proximo_vencimento)}` : ' · quitada'}
          </Text>
        </Pressable>
      ))}

      <Pressable style={styles.botao} onPress={() => router.push('/(app)/mais/dividas/nova' as Href)}>
        <Text style={styles.botaoTexto}>Nova dívida</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  carregando:  { marginTop: 40 },
  container:   { padding: 24, gap: 12 },
  resumo:      { backgroundColor: cores.primariaSuave, borderRadius: raio.md, padding: 16, gap: 2 },
  resumoRotulo:{ color: cores.textoMedio, fontSize: 13 },
  resumoValor: { color: cores.textoForte, fontSize: 24, fontWeight: '700' },
  card:        { borderWidth: 1, borderColor: '#ddd', borderRadius: raio.md, padding: 16, gap: 4 },
  cardTitulo:  { fontSize: 16, fontWeight: '600' },
  saldo:       { fontSize: 15, color: cores.textoForte },
  ajuda:       { fontSize: 13, color: '#777' },
  botao:       { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center', marginTop: 8 },
  botaoTexto:  { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
  erro:        { color: '#c62828', textAlign: 'center', padding: 16 },
});
