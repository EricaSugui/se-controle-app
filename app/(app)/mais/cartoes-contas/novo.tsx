import { useCallback, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { createCartaoConta, getCartoesContas } from '@/src/services/api/cartoesContas';
import { getPessoasRelacionadas } from '@/src/services/api/pessoas';
import {
  CartaoContaForm,
  candidatosAGestor,
  cartaoContaParaInput,
  parSaldoCompleto,
  type CartaoContaFormValues,
} from '@/src/components/domain/CartaoContaForm';
import { useAuth } from '@/src/context/AuthContext';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { useMoedas } from '@/src/context/MoedasContext';
import { criarEspacoPessoal, getCasas } from '@/src/services/api/casas';
import { avisoDaMoedaDaConta, espacoDaMoedaDaConta } from '@/src/utils/casas';
import type { Casa, CartaoConta, Pessoa, TipoCartaoConta } from '@/src/types';

function valoresIniciais(titularId: number | null, tipo: TipoCartaoConta = 'credito'): CartaoContaFormValues {
  return {
    nome: '',
    tipo,
    titularId,
    limite: null,
    diaFechamento: '',
    diaVencimento: '',
    contaDebitoId: null,
    moeda: 'BRL',
    saldoBase: null,
    saldoBaseData: '',
    gestoresIds: [],
  };
}

export default function NovoCartaoContaScreen() {
  const { user } = useAuth();
  // vindo da revisão do extrato: outra conta da mesma pessoa titular
  const pedido = useLocalSearchParams<{ tipo?: string; titularId?: string }>();
  const titularDefault = Number(pedido.titularId) || (user ? Number(user.id) : null);
  const tipoDefault: TipoCartaoConta = pedido.tipo === 'debito' ? 'debito' : 'credito';

  const [values, setValues] = useState<CartaoContaFormValues>(valoresIniciais(titularDefault));
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [contas, setContas] = useState<CartaoConta[]>([]);
  const [salvando, setSalvando] = useState(false);
  // null enquanto não chega: sem a lista não se oferece espaço nenhum
  const [casas, setCasas] = useState<Casa[] | null>(null);
  const { recarregar } = useMoedas();

  // A tela fica montada entre navegações — sem o reset, reabrir "+ Novo
  // cartão/conta" mostraria o que foi digitado na última vez.
  useFocusEffect(
    useCallback(() => {
      setValues(valoresIniciais(titularDefault, tipoDefault));
    }, [titularDefault, tipoDefault])
  );

  useFocusEffect(
    useCallback(() => {
      getPessoasRelacionadas(true).then(setPessoas).catch(() => {});
      getCartoesContas(true).then(setContas).catch(() => {});
      getCasas().then(setCasas).catch(() => {});
    }, [])
  );

  const souTitular = values.titularId != null && values.titularId === (user ? Number(user.id) : null);
  const nomeTitular = pessoas.find((p) => p.id === values.titularId)?.nome;

  const podeSalvar = values.nome.trim() !== '' && values.titularId != null && parSaldoCompleto(values);

  // o espaço é da própria pessoa: cadastrando para outra, não se oferece
  const espaco = casas && souTitular ? espacoDaMoedaDaConta(casas, values.moeda) : null;

  function salvar() {
    if (!podeSalvar) return;
    if (!espaco?.criar) {
      gravar(false);
      return;
    }
    confirmar(
      {
        titulo: `Criar o ${espaco.nomeDoEspaco}?`,
        mensagem: `Vamos criar o ${espaco.nomeDoEspaco} para os lançamentos desta conta.`,
        textoConfirmar: 'Criar',
        destrutivo: false,
      },
      () => gravar(true)
    );
  }

  async function gravar(criarEspaco: boolean) {
    setSalvando(true);
    try {
      // antes da conta: se ela falhar, o espaço fica e é reaproveitado na próxima tentativa
      if (criarEspaco) {
        await criarEspacoPessoal(values.moeda);
        await recarregar();
      }
      // Para outra pessoa: quem cadastra passa a gerenciar (o backend faz).
      await createCartaoConta(cartaoContaParaInput(values, { enviarGestores: souTitular }));
      router.back();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <CartaoContaForm
          values={values}
          onChange={setValues}
          pessoas={pessoas}
          contas={contas}
          avisoDaMoeda={espaco ? avisoDaMoedaDaConta(espaco, values.moeda) : null}
          gestores={
            souTitular
              ? { candidatos: candidatosAGestor(pessoas, values.titularId), editavel: true }
              : {
                  candidatos: [],
                  editavel: false,
                  aviso: `Você vai gerenciar esta conta junto com ${nomeTitular ?? 'quem é titular'}: importa extratos e edita. Quem é titular vê isso e pode retirar.`,
                }
          }
        />

        <Pressable
          style={[styles.botao, (!podeSalvar || salvando) && styles.botaoDesabilitado]}
          onPress={salvar}
          disabled={!podeSalvar || salvando}
        >
          {salvando
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.botaoTexto}>Salvar</Text>
          }
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:         { padding: 24, gap: 12 },
  botao:             { backgroundColor: '#1565c0', borderRadius: 8, padding: 14, alignItems: 'center', marginTop: 16 },
  botaoDesabilitado: { opacity: 0.5 },
  botaoTexto:        { color: '#fff', fontWeight: '600', fontSize: 15 },
});
