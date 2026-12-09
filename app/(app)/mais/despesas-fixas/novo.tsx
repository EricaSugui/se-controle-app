import { useCallback, useEffect, useState, useRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { createDespesaFixa } from '@/src/services/api/despesasFixas';
import { getCategorias } from '@/src/services/api/categorias';
import { getCartoesContas } from '@/src/services/api/cartoesContas';
import { getDashboard } from '@/src/services/api/dashboard';
import {
  DespesaFixaForm,
  despesaFixaParaInput,
  moedaDaFixaCompleta,
  type DespesaFixaFormValues,
} from '@/src/components/domain/DespesaFixaForm';
import { useAuth } from '@/src/context/AuthContext';
import { casaInicial } from '@/src/utils/casas';
import { competenciaAtual } from '@/src/utils/competencia';
import { notificar } from '@/src/utils/confirmar';
import { ChaveDeEnvio, mensagemDeErroAoSalvar } from '@/src/utils/chaveDeEnvio';
import type { CartaoConta, CasaDashboard, Categoria } from '@/src/types';

function hojeISO(): string {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

function valoresIniciais(): DespesaFixaFormValues {
  return {
    escopo: 'casa',
    casaId: null,
    categoriaId: null,
    descricao: '',
    tipoValor: 'fixo',
    valorReferencia: null,
    periodicidade: 'mensal',
    diaEsperado: '',
    vigenteDesde: hojeISO(),
    vigenteAte: '',
    cartaoContaPadraoId: null,
    moedaOriginal: null,
    valorOriginalReferencia: null,
  };
}

export default function NovaDespesaFixaScreen() {
  const { user } = useAuth();
  const [values, setValues] = useState<DespesaFixaFormValues>(valoresIniciais);
  const [casas, setCasas] = useState<CasaDashboard[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [cartoesContas, setCartoesContas] = useState<CartaoConta[]>([]);
  const [salvando, setSalvando] = useState(false);
  // idempotência: a mesma chave em toda tentativa de salvar estes dados
  const chaveDeEnvio = useRef(new ChaveDeEnvio()).current;

  // A tela fica montada entre navegações — sem o reset, reabrir "+ Nova
  // despesa fixa" mostraria o que foi digitado na última vez.
  useFocusEffect(
    useCallback(() => {
      setValues(valoresIniciais());
    }, [])
  );

  useFocusEffect(
    useCallback(() => {
      getDashboard(competenciaAtual()).then((d) => setCasas(d.casas)).catch(() => {});
      getCategorias(true).then(setCategorias).catch(() => {});
      getCartoesContas(true).then(setCartoesContas).catch(() => {});
    }, [])
  );

  useEffect(() => {
    // já vem escolhida a única opção ou a casa principal do Perfil
    if (values.casaId !== null) return;
    const inicial = casaInicial(casas, user?.casa_principal_id);
    if (inicial !== null) {
      const casa = casas.find((c) => c.id === inicial);
      setValues((v) => ({ ...v, escopo: casa?.pessoal ? 'pessoal' : 'casa', casaId: inicial }));
    }
  }, [casas, values.casaId, user?.casa_principal_id]);

  const diaEsperadoNum = Number(values.diaEsperado);
  const podeSalvar =
    (values.escopo === 'pessoal' || values.casaId != null) &&
    values.categoriaId != null &&
    values.descricao.trim() !== '' &&
    values.valorReferencia != null &&
    moedaDaFixaCompleta(values) &&
    Number.isInteger(diaEsperadoNum) &&
    diaEsperadoNum >= 1 &&
    diaEsperadoNum <= 31 &&
    values.vigenteDesde !== '' &&
    !salvando;

  async function salvar() {
    if (!podeSalvar || user == null) return;

    setSalvando(true);
    try {
      const dados = despesaFixaParaInput(values, Number(user.id));
      await createDespesaFixa(dados, chaveDeEnvio.obter(dados));
      chaveDeEnvio.renovar();
      router.back();
    } catch (e: unknown) {
      notificar('Erro', mensagemDeErroAoSalvar(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <DespesaFixaForm values={values} onChange={setValues} casas={casas} categorias={categorias} cartoesContas={cartoesContas} />

        <Pressable
          style={[styles.botao, !podeSalvar && styles.botaoDesabilitado]}
          onPress={salvar}
          disabled={!podeSalvar}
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
