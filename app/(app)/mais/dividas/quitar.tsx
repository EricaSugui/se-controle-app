import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CurrencyInput } from '@/src/components/ui/CurrencyInput';
import { DatePickerField } from '@/src/components/ui/DatePickerField';
import { createAntecipacao, getDivida, getPreviaDeAntecipacao } from '@/src/services/api/dividas';
import { cores, raio } from '@/src/theme/tokens';
import { ChaveDeEnvio, mensagemDeErroAoSalvar } from '@/src/utils/chaveDeEnvio';
import { notificar } from '@/src/utils/confirmar';
import { formatCurrency } from '@/src/utils/formatters';
import { hojeLocal } from '@/src/utils/carteira';
import type { AntecipacaoInput, AntecipacaoPrevia, Divida } from '@/src/types';

export default function QuitarDividaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [divida, setDivida] = useState<Divida | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [parcial, setParcial] = useState(false);
  const [data, setData] = useState(hojeLocal());
  const [pago, setPago] = useState<number | null>(null);
  const [parcelas, setParcelas] = useState('');
  const [valorParcela, setValorParcela] = useState<number | null>(null);
  const [previa, setPrevia] = useState<AntecipacaoPrevia | null>(null);
  const [erroPrevia, setErroPrevia] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const chave = useRef(new ChaveDeEnvio());

  useEffect(() => {
    getDivida(Number(id)).then(setDivida).catch((e: Error) => setErro(e.message));
  }, [id]);

  const n = Number(parcelas);
  const completo = pago !== null && data !== '' && (!parcial || (valorParcela !== null && Number.isInteger(n) && n >= 1));
  const input: AntecipacaoInput | null = completo
    ? { data, valor_pago: pago!, ...(parcial ? { parcelas: n, valor_parcela: valorParcela! } : {}) }
    : null;

  // mostra o resultado assim que os dados estão completos, sem gravar nada
  useEffect(() => {
    setPrevia(null);
    setErroPrevia(null);
    if (!input) return;
    let ativo = true;
    getPreviaDeAntecipacao(Number(id), input)
      .then((p) => ativo && setPrevia(p))
      .catch((e: Error) => ativo && setErroPrevia(e.message));
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, parcial, data, pago, parcelas, valorParcela]);

  async function salvar() {
    if (!input) return;
    setSalvando(true);
    try {
      await createAntecipacao(Number(id), input, chave.current.obter(input));
      chave.current.renovar();
      router.back();
    } catch (e: unknown) {
      notificar('Não foi possível registrar', mensagemDeErroAoSalvar(e));
    } finally {
      setSalvando(false);
    }
  }

  if (erro) return <Text style={styles.erro}>{erro}</Text>;
  if (!divida) return <ActivityIndicator size="large" style={styles.carregando} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.ajuda}>Falta pagar {formatCurrency(divida.saldo_devedor)} de principal, em parcelas já em vigor.</Text>

        <View style={styles.fichas}>
          {([[false, 'Quitar tudo'], [true, 'Quitar só uma parte']] as const).map(([valor, nome]) => (
            <Pressable key={nome} style={[styles.ficha, parcial === valor && styles.fichaAtiva]} onPress={() => setParcial(valor)} accessibilityRole="button">
              <Text style={[styles.fichaTexto, parcial === valor && styles.fichaTextoAtivo]}>{nome}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Dia do pagamento</Text>
        <View>
          <DatePickerField valor={data} onSelecionar={setData} />
        </View>

        <Text style={styles.label}>Quanto você pagou</Text>
        <CurrencyInput value={pago} onChange={setPago} />

        {parcial && (
          <>
            <Text style={styles.ajuda}>
              Quando se paga só uma parte, o banco recalcula as parcelas que sobram. Informe como ele recalculou; você pode corrigir depois desfazendo e registrando de novo.
            </Text>
            <Text style={styles.label}>Parcelas que restaram</Text>
            <TextInput style={styles.input} value={parcelas} onChangeText={(t) => setParcelas(t.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={3} />
            <Text style={styles.label}>Valor de cada parcela nova</Text>
            <CurrencyInput value={valorParcela} onChange={setValorParcela} />
          </>
        )}

        {erroPrevia && <Text style={styles.erro}>{erroPrevia}</Text>}
        {previa && (
          <View style={styles.previa}>
            <Text style={styles.previaRotulo}>Você economiza</Text>
            <Text style={styles.previaValor}>{formatCurrency(previa.economia)}</Text>
            <Text style={styles.ajuda}>
              Juros desta quitação: {formatCurrency(previa.juros)} (vira despesa sua em Juros e encargos). Principal quitado:{' '}
              {formatCurrency(previa.principal_antes - previa.principal_depois)}. {previa.parcelas_encerradas}{' '}
              {previa.parcelas_encerradas === 1 ? 'parcela é encerrada' : 'parcelas são encerradas'}
              {previa.novas.length > 0 ? ` e entram ${previa.novas.length} novas` : ''}.
            </Text>
          </View>
        )}

        <Pressable style={[styles.botao, (!previa || salvando) && styles.desabilitado]} disabled={!previa || salvando} onPress={salvar}>
          {salvando ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={styles.botaoTexto}>Registrar quitação</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  carregando:   { marginTop: 40 },
  container:    { padding: 24, gap: 8 },
  label:        { fontSize: 14, color: '#555', marginTop: 10 },
  input:        { borderWidth: 1, borderColor: '#ccc', borderRadius: raio.md, padding: 10, fontSize: 16 },
  fichas:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  ficha:        { borderWidth: 1, borderColor: '#ccc', borderRadius: raio.md, paddingVertical: 10, paddingHorizontal: 14 },
  fichaAtiva:   { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  fichaTexto:   { fontSize: 14, color: '#555' },
  fichaTextoAtivo: { color: cores.primaria, fontWeight: '600' },
  previa:       { backgroundColor: cores.primariaSuave, borderRadius: raio.md, padding: 16, gap: 4, marginTop: 14 },
  previaRotulo: { color: cores.textoMedio, fontSize: 13 },
  previaValor:  { color: cores.textoForte, fontSize: 24, fontWeight: '700' },
  ajuda:        { fontSize: 13, color: '#777' },
  erro:         { color: '#c62828', fontSize: 13, marginTop: 8 },
  botao:        { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center', marginTop: 16 },
  desabilitado: { opacity: 0.5 },
  botaoTexto:   { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
});
