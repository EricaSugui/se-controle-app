import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { ConferenciaDeSaldo } from '@/src/components/domain/ConferenciaDeSaldo';
import { CurrencyInput } from '@/src/components/ui/CurrencyInput';
import { DatePickerField } from '@/src/components/ui/DatePickerField';
import { getConferenciaDaConta } from '@/src/services/api/importacoesExtrato';
import { notificar } from '@/src/utils/confirmar';
import { cores, raio } from '@/src/theme/tokens';
import type { ConferenciaSaldo } from '@/src/types';

const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Conferir com o saldo digitado (do app do banco, ou quando o arquivo não traz).
export default function ConferirSaldoScreen() {
  const { cartaoId, nome } = useLocalSearchParams<{ cartaoId: string; nome?: string }>();
  const [data, setData] = useState(hoje());
  const [valor, setValor] = useState<number | null>(null);
  const [negativo, setNegativo] = useState(false);
  const [conferencia, setConferencia] = useState<ConferenciaSaldo | null>(null);
  const [carregando, setCarregando] = useState(false);

  // o quadro vale para o que foi conferido: mudou um campo, ele sai
  function mudar<T>(gravar: (v: T) => void) {
    return (v: T) => {
      gravar(v);
      setConferencia(null);
    };
  }

  async function conferir() {
    if (valor == null || !data) return;
    setCarregando(true);
    try {
      setConferencia(await getConferenciaDaConta(Number(cartaoId), data, negativo ? -valor : valor));
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setCarregando(false);
    }
  }

  const pronto = valor != null && !!data && !carregando;

  return (
    <ScrollView contentContainerStyle={styles.conteudo}>
      {!!nome && <Text style={styles.titulo}>{nome}</Text>}
      <Text style={styles.ajuda}>Copie do app do banco o saldo no fim de um dia.</Text>

      <Text style={styles.rotulo}>Saldo no banco</Text>
      <CurrencyInput value={valor} onChange={mudar(setValor)} />
      <Pressable onPress={() => mudar(setNegativo)(!negativo)} accessibilityRole="checkbox" accessibilityState={{ checked: negativo }}>
        <Text style={styles.marcar}>{`${negativo ? '☑' : '☐'} O saldo está negativo`}</Text>
      </Pressable>

      <Text style={styles.rotulo}>No fim do dia</Text>
      <View>
        <DatePickerField valor={data} onSelecionar={mudar(setData)} />
      </View>

      <Pressable style={[styles.botao, !pronto && styles.desabilitado]} onPress={conferir} disabled={!pronto}>
        {carregando ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={styles.botaoTexto}>Conferir</Text>}
      </Pressable>

      {conferencia && <ConferenciaDeSaldo conferencia={conferencia} onMudou={conferir} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  conteudo:     { padding: 16, gap: 8, width: '100%', maxWidth: 640, alignSelf: 'center' },
  titulo:       { fontSize: 20, fontWeight: 'bold' },
  rotulo:       { fontSize: 13, color: cores.textoMedio, marginTop: 4 },
  ajuda:        { fontSize: 13, color: cores.textoSuave },
  marcar:       { fontSize: 14, color: cores.textoForte, paddingVertical: 4 },
  botao:        { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center', marginTop: 8 },
  botaoTexto:   { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
  desabilitado: { opacity: 0.5 },
});
