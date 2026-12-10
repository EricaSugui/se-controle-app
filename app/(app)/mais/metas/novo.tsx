import { useCallback, useEffect, useState, useRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { createMeta } from '@/src/services/api/metas';
import { getDashboard } from '@/src/services/api/dashboard';
import { MetaForm, type MetaFormValues } from '@/src/components/domain/MetaForm';
import { useAuth } from '@/src/context/AuthContext';
import { competenciaAtual } from '@/src/utils/competencia';
import { espacoPessoal } from '@/src/utils/casas';
import { notificar } from '@/src/utils/confirmar';
import { ChaveDeEnvio, mensagemDeErroAoSalvar } from '@/src/utils/chaveDeEnvio';
import type { CasaDashboard } from '@/src/types';

export default function NovaMetaScreen() {
  const { user } = useAuth();
  const usuarioPessoaId = Number(user?.id);

  const [values, setValues] = useState<MetaFormValues>({
    pessoaId: usuarioPessoaId || null,
    casaId: null,
    objetivo: '',
    valorAtual: null,
    meta: null,
    falta: null,
  });
  const [casas, setCasas] = useState<CasaDashboard[]>([]);
  const [salvando, setSalvando] = useState(false);
  // idempotência: a mesma chave em toda tentativa de salvar estes dados
  const chaveDeEnvio = useRef(new ChaveDeEnvio()).current;

  // A tela fica montada entre navegações — sem o reset, reabrir "+ Nova
  // meta" mostraria o que foi digitado na última vez.
  useFocusEffect(
    useCallback(() => {
      setValues({
        pessoaId: usuarioPessoaId || null,
        casaId: null,
        objetivo: '',
        valorAtual: null,
        meta: null,
        falta: null,
      });
    }, [usuarioPessoaId])
  );

  useFocusEffect(
    useCallback(() => {
      getDashboard(competenciaAtual()).then((d) => setCasas(d.casas)).catch(() => {});
    }, [])
  );

  // Meta nova começa no espaço pessoal (o "Pessoal" de hoje), no lugar da
  // meta pessoal antiga, ligada à pessoa e sem casa.
  useEffect(() => {
    const pessoal = espacoPessoal(casas);
    if (pessoal && values.casaId === null && values.pessoaId === usuarioPessoaId) {
      setValues((v) => ({ ...v, pessoaId: null, casaId: pessoal.id }));
    }
  }, [casas, values.casaId, values.pessoaId, usuarioPessoaId]);

  const escopoValido = (values.pessoaId != null) !== (values.casaId != null);
  const podeSalvar = values.objetivo.trim() !== '' && escopoValido && !salvando;

  async function salvar() {
    if (!values.objetivo.trim() || !escopoValido) return;

    setSalvando(true);
    try {
      const dados = {
        objetivo: values.objetivo.trim(),
        valor_atual: values.valorAtual ?? 0,
        meta: values.meta,
        falta: values.falta,
        pessoa_id: values.pessoaId,
        casa_id: values.casaId,
      };
      await createMeta(dados, chaveDeEnvio.obter(dados));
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
        <MetaForm
          values={values}
          onChange={setValues}
          casas={casas}
          usuarioPessoaId={usuarioPessoaId}
          mostrarEscopo
        />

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
