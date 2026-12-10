import { useCallback, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { getAjustesDaCarteira, getCartoesContas, updateCarteira, type MudancaNaCarteira } from '@/src/services/api/cartoesContas';
import { getPessoasRelacionadas } from '@/src/services/api/pessoas';
import { candidatosAGestor } from '@/src/components/domain/CartaoContaForm';
import { SaqueEDeposito } from '@/src/components/domain/SaqueEDeposito';
import { CurrencyInput } from '@/src/components/ui/CurrencyInput';
import { AVISO_SALDO_NEGATIVO, hojeLocal, LANCE_ANTES_DE_GUARDAR, textoDaDiferenca, textoDoAjuste } from '@/src/utils/carteira';
import { notificar } from '@/src/utils/confirmar';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { moedaDaConta } from '@/src/utils/moeda';
import type { AjusteDaCarteira, CartaoConta, Pessoa } from '@/src/types';

export default function CarteiraScreen() {
  const { cartaoId } = useLocalSearchParams<{ cartaoId: string }>();
  const navigation = useNavigation();
  const [carteira, setCarteira] = useState<CartaoConta | null>(null);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [naMao, setNaMao] = useState<number | null>(null);
  const [autorizados, setAutorizados] = useState<number[]>([]);
  const [ajustes, setAjustes] = useState<AjusteDaCarteira[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      const contas = await getCartoesContas(undefined, { comCarteiras: true });
      const achada = contas.find((c) => c.id === Number(cartaoId)) ?? null;
      if (!achada) throw new Error('Carteira não encontrada.');
      setCarteira(achada);
      setAutorizados(achada.gestores.map((g) => g.pessoa_id));
      navigation.setOptions({ title: achada.nome });
      setAjustes(await getAjustesDaCarteira(achada.id));
    } catch (e: unknown) {
      setErro((e as Error).message);
    }
  }, [cartaoId, navigation]);

  useFocusEffect(
    useCallback(() => {
      // a tela é reaproveitada: não mostrar a carteira aberta antes
      setCarteira(null);
      setNaMao(null);
      setAjustes([]);
      carregar();
      getPessoasRelacionadas(true).then(setPessoas).catch(() => {});
    }, [carregar])
  );

  async function gravar(mudanca: MudancaNaCarteira, aviso: string) {
    if (!carteira) return;
    setSalvando(true);
    try {
      await updateCarteira(carteira.id, mudanca);
      setNaMao(null);
      await carregar();
      notificar('Pronto', aviso);
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  if (erro) return <Text style={styles.erro}>{erro}</Text>;
  if (!carteira) return <ActivityIndicator size="large" style={styles.carregando} />;

  const souTitular = carteira.papel === 'titular';
  const moeda = moedaDaConta(carteira);
  const saldo = carteira.saldo_atual ?? null;
  const candidatos = candidatosAGestor(pessoas, carteira.titular_id);
  const diferenca = textoDaDiferenca(saldo, naMao, moeda);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {saldo === null ? (
          <Text style={styles.ajuda}>Sem o valor na mão, ainda não há saldo para mostrar.</Text>
        ) : (
          <>
            <Text style={styles.label}>Saldo pelo que está lançado</Text>
            <Text style={[styles.saldo, saldo < 0 && styles.negativo]}>{formatCurrency(saldo, moeda)}</Text>
            {saldo < 0 && <Text style={styles.aviso}>{AVISO_SALDO_NEGATIVO}</Text>}
          </>
        )}

        <Text style={styles.label}>
          {souTitular ? 'Quanto você tem na mão agora?' : 'Quanto há nesta carteira agora?'}
        </Text>
        <CurrencyInput moeda={moeda} value={naMao} onChange={setNaMao} />
        <Text style={styles.ajuda}>
          O que você lançar daqui para a frente, com data de hoje ou depois, desconta deste valor.
        </Text>
        {diferenca && (
          <>
            <Text style={styles.diferenca}>{diferenca}</Text>
            <Text style={styles.aviso}>{LANCE_ANTES_DE_GUARDAR}</Text>
          </>
        )}
        <Pressable
          style={[styles.botao, (naMao === null || salvando) && styles.botaoDesabilitado]}
          disabled={naMao === null || salvando}
          onPress={() => gravar({ saldo_base: naMao!, saldo_base_data: hojeLocal() }, 'Valor na mão guardado.')}
        >
          <Text style={styles.botaoTexto}>Guardar valor</Text>
        </Pressable>

        <SaqueEDeposito carteira={carteira} onMudou={carregar} />

        {ajustes.length > 0 && (
          <>
            <Text style={styles.titulo}>Correções do valor na mão</Text>
            {ajustes.map((a) => (
              <View key={a.id} style={styles.ajuste}>
                <Text style={styles.ajusteTexto}>{textoDoAjuste(a, moeda)}</Text>
                <Text style={styles.ajuda}>
                  {formatDate(hojeLocal(new Date(a.criado_em)))}
                  {a.feito_por_nome ? ` · ${a.feito_por_nome}` : ''}
                </Text>
              </View>
            ))}
          </>
        )}

        {souTitular ? (
          <>
            <Text style={styles.titulo}>Quem pode lançar por você</Text>
            <Text style={styles.ajuda}>
              Quem você marcar vê esta carteira e o saldo, e pode lançar o dinheiro que entrou ou saiu dela.
            </Text>
            {candidatos.length === 0 ? (
              <Text style={styles.ajuda}>Ninguém das suas casas com login para escolher.</Text>
            ) : (
              <>
                <View style={styles.fichas}>
                  {candidatos.map((p) => {
                    const ativo = autorizados.includes(p.id);
                    return (
                      <Pressable
                        key={p.id}
                        style={[styles.ficha, ativo && styles.fichaAtiva]}
                        onPress={() => setAutorizados(ativo ? autorizados.filter((id) => id !== p.id) : [...autorizados, p.id])}
                      >
                        <Text style={[styles.fichaTexto, ativo && styles.fichaTextoAtivo]}>{p.nome}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Pressable
                  style={[styles.botao, salvando && styles.botaoDesabilitado]}
                  disabled={salvando}
                  onPress={() => gravar({ gestores_ids: autorizados }, 'Autorização guardada.')}
                >
                  <Text style={styles.botaoTexto}>Guardar quem pode lançar</Text>
                </Pressable>
              </>
            )}
          </>
        ) : (
          <Text style={styles.ajuda}>Você foi autorizado a lançar nesta carteira. Só quem é dono muda isso.</Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  carregando:        { marginTop: 40 },
  container:         { padding: 24, gap: 8 },
  titulo:            { fontSize: 16, fontWeight: '600', marginTop: 28 },
  label:             { fontSize: 14, color: '#555', marginTop: 10 },
  saldo:             { fontSize: 26, fontWeight: '700' },
  negativo:          { color: '#c62828' },
  aviso:             { fontSize: 13, color: '#e65100' },
  diferenca:         { fontSize: 14, fontWeight: '600', marginTop: 8 },
  ajuda:             { fontSize: 13, color: '#777' },
  botao:             { backgroundColor: '#1565c0', borderRadius: 8, padding: 14, alignItems: 'center', marginTop: 8 },
  botaoDesabilitado: { opacity: 0.5 },
  botaoTexto:        { color: '#fff', fontWeight: '600', fontSize: 15 },
  fichas:            { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ficha:             { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14 },
  fichaAtiva:        { borderColor: '#1565c0', backgroundColor: '#e3f2fd' },
  fichaTexto:        { fontSize: 14, color: '#555' },
  fichaTextoAtivo:   { color: '#1565c0', fontWeight: '600' },
  ajuste:            { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#ddd' },
  ajusteTexto:       { fontSize: 14 },
  erro:              { color: '#c62828', textAlign: 'center', padding: 16 },
});
