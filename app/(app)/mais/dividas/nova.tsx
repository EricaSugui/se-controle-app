import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/src/context/AuthContext';
import { CasaDosJuros } from '@/src/components/domain/CasaDosJuros';
import { CartaoContaSelector } from '@/src/components/ui/CartaoContaSelector';
import { CurrencyInput } from '@/src/components/ui/CurrencyInput';
import { DatePickerField } from '@/src/components/ui/DatePickerField';
import { getCartoesContas } from '@/src/services/api/cartoesContas';
import { createDivida, getPreviaDeDivida } from '@/src/services/api/dividas';
import { cores, raio } from '@/src/theme/tokens';
import { ChaveDeEnvio, mensagemDeErroAoSalvar } from '@/src/utils/chaveDeEnvio';
import { notificar } from '@/src/utils/confirmar';
import { formatCurrency } from '@/src/utils/formatters';
import type { CartaoConta, DividaInput, PreviaDeDivida } from '@/src/types';

export default function NovaDividaScreen() {
  const { user } = useAuth();
  const [tipo, setTipo] = useState<'consignado' | 'banco'>('consignado');
  const [contas, setContas] = useState<CartaoConta[]>([]);
  const [contaId, setContaId] = useState<number | null>(null);
  const [casaId, setCasaId] = useState<number | null>(null);
  const [descricao, setDescricao] = useState('Consignado');
  const [principal, setPrincipal] = useState<number | null>(null);
  const [parcelas, setParcelas] = useState('');
  const [valorParcela, setValorParcela] = useState<number | null>(null);
  const [primeiro, setPrimeiro] = useState('');
  const [previa, setPrevia] = useState<PreviaDeDivida | null>(null);
  const [erroPrevia, setErroPrevia] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const chave = useRef(new ChaveDeEnvio());

  const n = Number(parcelas);
  // empréstimo do banco: a parcela sai de uma conta de débito sua
  useEffect(() => {
    getCartoesContas(true).then((cs) => setContas(cs.filter((c) => c.tipo === 'debito' && c.titular_id === Number(user?.id)))).catch(() => {});
  }, [user?.id]);

  function escolherTipo(t: 'consignado' | 'banco') {
    setTipo(t);
    setDescricao((atual) => (atual === 'Consignado' && t === 'banco' ? 'Empréstimo do banco' : atual === 'Empréstimo do banco' && t === 'consignado' ? 'Consignado' : atual));
  }

  const completo = (tipo === 'consignado' || contaId !== null) && principal !== null && valorParcela !== null && primeiro !== '' && Number.isInteger(n) && n >= 1;
  const input: DividaInput | null = completo
    ? { descricao: descricao.trim(), tipo, cartao_conta_id: tipo === 'banco' ? contaId : null, casa_id: tipo === 'banco' ? casaId : null, principal: principal!, parcelas: n, valor_parcela: valorParcela!, primeiro_vencimento: primeiro }
    : null;

  // mostra os juros assim que os dados estão completos, sem gravar nada
  useEffect(() => {
    setPrevia(null);
    setErroPrevia(null);
    if (!input) return;
    let ativo = true;
    getPreviaDeDivida(input)
      .then((p) => ativo && setPrevia(p))
      .catch((e: Error) => ativo && setErroPrevia(e.message));
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tipo, contaId, casaId, principal, parcelas, valorParcela, primeiro]);

  async function salvar() {
    if (!input || !input.descricao) return;
    setSalvando(true);
    try {
      const criada = await createDivida(input, chave.current.obter(input));
      chave.current.renovar();
      router.replace(`/(app)/mais/dividas/${criada.id}` as never);
    } catch (e: unknown) {
      notificar('Não foi possível salvar', mensagemDeErroAoSalvar(e));
    } finally {
      setSalvando(false);
    }
  }

  const pronto = !!input && !!input.descricao && !!previa && !salvando;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Que tipo de empréstimo?</Text>
        <View style={styles.fichas}>
          {([['consignado', 'Consignado (desconto em folha)'], ['banco', 'Empréstimo do banco (debita da conta)']] as const).map(([t, nome]) => (
            <Pressable key={t} style={[styles.ficha, tipo === t && styles.fichaAtiva]} onPress={() => escolherTipo(t)} accessibilityRole="button">
              <Text style={[styles.fichaTexto, tipo === t && styles.fichaTextoAtivo]}>{nome}</Text>
            </Pressable>
          ))}
        </View>
        {tipo === 'banco' && (
          <>
            <Text style={styles.label}>Conta de onde a parcela sai</Text>
            <CartaoContaSelector contas={contas} contaSelecionadaId={contaId} onSelect={setContaId} nenhumLabel="Escolha a conta" />
            <Text style={styles.label}>De quem são os juros?</Text>
            <CasaDosJuros valor={casaId} onChange={setCasaId} />
          </>
        )}

        <Text style={styles.label}>Nome</Text>
        <TextInput style={styles.input} value={descricao} onChangeText={setDescricao} maxLength={120} />

        <Text style={styles.label}>Quanto você recebeu</Text>
        <CurrencyInput value={principal} onChange={setPrincipal} />

        <Text style={styles.label}>Número de parcelas</Text>
        <TextInput style={styles.input} value={parcelas} onChangeText={(t) => setParcelas(t.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={3} />

        <Text style={styles.label}>Valor de cada parcela</Text>
        <CurrencyInput value={valorParcela} onChange={setValorParcela} />

        <Text style={styles.label}>Vencimento da primeira parcela</Text>
        <View>
          <DatePickerField valor={primeiro} onSelecionar={setPrimeiro} />
        </View>

        {erroPrevia && <Text style={styles.erro}>{erroPrevia}</Text>}
        {previa && (
          <View style={styles.previa}>
            <Text style={styles.previaRotulo}>Você vai pagar de juros</Text>
            <Text style={styles.previaValor}>{formatCurrency(previa.juros_total)}</Text>
            <Text style={styles.ajuda}>
              Total a pagar: {formatCurrency(previa.total_a_pagar)}. O juro de cada parcela é calculado sobre o que ainda se deve,
              por isso é maior no começo.
            </Text>
          </View>
        )}

        <Pressable style={[styles.botao, !pronto && styles.desabilitado]} disabled={!pronto} onPress={salvar}>
          {salvando ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={styles.botaoTexto}>Salvar dívida</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:    { padding: 24, gap: 8 },
  label:        { fontSize: 14, color: '#555', marginTop: 10 },
  input:        { borderWidth: 1, borderColor: '#ccc', borderRadius: raio.md, padding: 10, fontSize: 16 },
  previa:       { backgroundColor: cores.primariaSuave, borderRadius: raio.md, padding: 16, gap: 4, marginTop: 14 },
  previaRotulo: { color: cores.textoMedio, fontSize: 13 },
  previaValor:  { color: cores.textoForte, fontSize: 24, fontWeight: '700' },
  ajuda:        { fontSize: 13, color: '#777' },
  fichas:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ficha:        { borderWidth: 1, borderColor: '#ccc', borderRadius: raio.md, paddingVertical: 10, paddingHorizontal: 14 },
  fichaAtiva:   { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  fichaTexto:   { fontSize: 14, color: '#555' },
  fichaTextoAtivo: { color: cores.primaria, fontWeight: '600' },
  erro:         { color: '#c62828', fontSize: 13, marginTop: 8 },
  botao:        { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center', marginTop: 16 },
  desabilitado: { opacity: 0.5 },
  botaoTexto:   { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
});
