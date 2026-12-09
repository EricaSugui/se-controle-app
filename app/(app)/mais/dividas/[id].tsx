import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, type Href, useLocalSearchParams, useNavigation } from 'expo-router';
import { CasaDosJuros } from '@/src/components/domain/CasaDosJuros';
import { deleteAntecipacao, deleteDivida, getDivida, marcarParcela, mudarCasaDosJuros } from '@/src/services/api/dividas';
import { cores, raio } from '@/src/theme/tokens';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import type { Divida } from '@/src/types';

export default function DividaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const [divida, setDivida] = useState<Divida | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setDivida(null);
      setErro(null);
      getDivida(Number(id))
        .then((d) => {
          setDivida(d);
          navigation.setOptions({ title: d.descricao });
        })
        .catch((e: Error) => setErro(e.message));
    }, [id, navigation])
  );

  async function mudar(numero: number, paga: boolean | null) {
    try {
      setDivida(await marcarParcela(Number(id), numero, paga));
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    }
  }

  async function mudarCasa(casaId: number | null) {
    try {
      setDivida(await mudarCasaDosJuros(Number(id), casaId));
    } catch (e: unknown) {
      notificar('Não foi possível mudar', (e as Error).message);
    }
  }

  function desfazerQuitacao(antecipacaoId: number) {
    confirmar(
      { titulo: 'Desfazer quitação', mensagem: 'As parcelas voltam como estavam e o juro desta quitação sai das despesas.', textoConfirmar: 'Desfazer' },
      async () => {
        try {
          setDivida(await deleteAntecipacao(Number(id), antecipacaoId));
        } catch (e: unknown) {
          notificar('Não foi possível desfazer', (e as Error).message);
        }
      }
    );
  }

  function apagar() {
    confirmar(
      { titulo: 'Apagar dívida', mensagem: 'A dívida e as parcelas saem do app. Isso não desfaz nada no banco.', textoConfirmar: 'Apagar' },
      async () => {
        try {
          await deleteDivida(Number(id));
          router.back();
        } catch (e: unknown) {
          notificar('Erro', (e as Error).message);
        }
      }
    );
  }

  if (erro) return <Text style={styles.erro}>{erro}</Text>;
  if (!divida) return <ActivityIndicator size="large" style={styles.carregando} />;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.rotulo}>Falta pagar</Text>
      <Text style={styles.saldo}>{formatCurrency(divida.saldo_devedor)}</Text>
      <Text style={styles.ajuda}>
        {divida.tipo === 'fatura' ? 'Parcelado' : 'Recebido'} {formatCurrency(divida.principal)} · {divida.parcelas_pagas} de {divida.quantidade_parcelas} parcelas pagas ·
        juros no total {formatCurrency(divida.juros_total)}
      </Text>

      {divida.tipo === 'fatura' && divida.fatura_mes_referencia && (
        <Text style={styles.ajuda}>Fatura parcelada: {divida.fatura_mes_referencia}</Text>
      )}
      {divida.tipo === 'fatura' && !!divida.entrada && (
        <Text style={styles.ajuda}>Entrada de {formatCurrency(divida.entrada)} na fatura de {formatDate(divida.entrada_data ?? '')}</Text>
      )}

      {divida.tipo === 'banco' && (
        <>
          <Text style={styles.titulo}>De quem são os juros?</Text>
          <CasaDosJuros valor={divida.casa_id ?? null} onChange={mudarCasa} />
        </>
      )}

      {divida.quitada ? (
        <Text style={styles.quitada}>Dívida quitada.</Text>
      ) : (
        <Pressable style={styles.quitar} onPress={() => router.push(`/(app)/mais/dividas/quitar?id=${divida.id}` as Href)}>
          <Text style={styles.quitarTexto}>Quitar antes do prazo</Text>
        </Pressable>
      )}

      {(divida.antecipacoes ?? []).length > 0 && (
        <>
          <Text style={styles.titulo}>Quitações</Text>
          {divida.antecipacoes!.map((a) => (
            <View key={a.id} style={styles.linha}>
              <View style={{ flex: 1 }}>
                <Text style={styles.linhaTitulo}>
                  {a.total ? 'Quitação total' : 'Quitação parcial'} · {formatDate(a.data)} · {formatCurrency(a.valor_pago)}
                </Text>
                <Text style={styles.ajuda}>
                  juros {formatCurrency(a.juros)} · economia {formatCurrency(a.economia)}
                  {a.novas_parcelas ? ` · ${a.novas_parcelas} parcelas novas de ${formatCurrency(a.novo_valor_parcela ?? 0)}` : ''}
                </Text>
              </View>
              <Pressable onPress={() => desfazerQuitacao(a.id)} hitSlop={8} accessibilityRole="button">
                <Text style={styles.acaoFraca}>Desfazer</Text>
              </Pressable>
            </View>
          ))}
        </>
      )}

      <Text style={styles.titulo}>Parcelas</Text>
      <Text style={styles.ajuda}>
        A parcela vale como paga quando o vencimento chega (o desconto em folha não aparece no extrato). Toque para marcar ou desfazer.
      </Text>
      {divida.parcelas.map((p) => (
        <View key={p.numero} style={[styles.linha, p.paga && styles.linhaPaga]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.linhaTitulo}>
              {p.ordem ?? p.numero}ª · {formatDate(p.vencimento)} · {formatCurrency(p.valor)}
            </Text>
            <Text style={styles.ajuda}>
              principal {formatCurrency(p.principal)} · juros {formatCurrency(p.juros)}
            </Text>
          </View>
          <Pressable onPress={() => mudar(p.numero, !p.paga)} hitSlop={8} accessibilityRole="button">
            <Text style={styles.acao}>{p.paga ? 'Paga ✓' : 'Marcar paga'}</Text>
          </Pressable>
          {!p.automatica && (
            <Pressable onPress={() => mudar(p.numero, null)} hitSlop={8} accessibilityRole="button">
              <Text style={styles.acaoFraca}>Automática</Text>
            </Pressable>
          )}
        </View>
      ))}

      <Pressable onPress={apagar} style={styles.apagar}>
        <Text style={styles.apagarTexto}>Apagar dívida</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  carregando:  { marginTop: 40 },
  container:   { padding: 24, gap: 6 },
  rotulo:      { fontSize: 14, color: '#555' },
  saldo:       { fontSize: 28, fontWeight: '700', color: cores.textoForte },
  titulo:      { fontSize: 16, fontWeight: '600', marginTop: 24 },
  ajuda:       { fontSize: 13, color: '#777' },
  linha:       { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#ddd', borderRadius: raio.md, padding: 12, marginTop: 6 },
  linhaPaga:   { backgroundColor: cores.primariaSuave },
  linhaTitulo: { fontSize: 14, color: cores.textoForte },
  acao:        { color: cores.primaria, fontWeight: '600', fontSize: 13 },
  acaoFraca:   { color: '#777', fontSize: 12 },
  quitada:     { color: cores.textoMedio, fontSize: 14, marginTop: 12 },
  quitar:      { borderWidth: 1, borderColor: cores.primaria, borderRadius: raio.md, padding: 12, alignItems: 'center', marginTop: 16 },
  quitarTexto: { color: cores.primaria, fontWeight: '600', fontSize: 14 },
  apagar:      { marginTop: 32, alignItems: 'center' },
  apagarTexto: { color: '#c62828', fontSize: 14 },
  erro:        { color: '#c62828', textAlign: 'center', padding: 16 },
});
