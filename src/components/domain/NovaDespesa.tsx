import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { createCompra, createCompraEmGrupo } from '@/src/services/api/compras';
import { getCategorias } from '@/src/services/api/categorias';
import { getFormasPagamento } from '@/src/services/api/formasPagamento';
import { getCartoesContas, saldoNegativoDaCarteira } from '@/src/services/api/cartoesContas';
import { AVISO_SALDO_NEGATIVO } from '@/src/utils/carteira';
import { formatCurrency } from '@/src/utils/formatters';
import { useMoedaDaCasa } from '@/src/context/MoedasContext';
import { getMembros } from '@/src/services/api/casas';
import { getDashboard } from '@/src/services/api/dashboard';
import { CompraForm, type CompraFormValues } from '@/src/components/domain/CompraForm';
import { MeiosDaCompra } from '@/src/components/domain/MeiosDaCompra';
import { erroDosMeios, meioVazio, meiosParaApi, paraUmMeio, paraVariosMeios, type MeioRascunho } from '@/src/utils/meiosDaCompra';
import { VinculoRecorrencia } from '@/src/components/domain/VinculoRecorrencia';
import { useAuth } from '@/src/context/AuthContext';
import { casaInicial } from '@/src/utils/casas';
import { competenciaAtual, competenciaDaData } from '@/src/utils/competencia';
import type { PreValoresDespesa } from '@/src/utils/importacaoExtrato';
import type { PreValoresDeNota } from '@/src/utils/comprovantes';
import { moedaParaApi, SEM_MOEDA } from '@/src/utils/moeda';
import { notificar } from '@/src/utils/confirmar';
import { ChaveDeEnvio, mensagemDeErroAoSalvar } from '@/src/utils/chaveDeEnvio';
import { PADRAO_DA_CASA, pagadoresParaApi } from '@/src/utils/quemPaga';
import { ajusteDeEscopo, moedaDoContrato, type OcorrenciaRecorrente } from '@/src/utils/vinculoRecorrencia';
import type { CartaoConta, CasaDashboard, Categoria, Compra, FormaPagamento, MembroCasa } from '@/src/types';

// Formulário único de despesa. Usado por:
// - Despesas → "+ Nova despesa" (app/(app)/despesas/novo.tsx);
// - Despesas fixas → "Registrar pagamento"
//   (app/(app)/mais/despesas-fixas/pagamento.tsx), já com a conta escolhida;
// - Importar extrato → revisão, já com valor, data, descrição e conta do
//   extrato (e o que a sugestão trouxer).
// Proposta: docs/propostas/proposta-ux-vinculo-despesas-contas-recorrentes.md
// (workspace), seção 7: um único fluxo, com diferentes portas de entrada.

function hojeISO(): string {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

function valoresIniciais(pre?: PreValoresDespesa | PreValoresDeNota | null): CompraFormValues {
  const base: CompraFormValues = {
    casaId: null,
    pessoaId: null,
    categoriaId: null,
    descricao: '',
    cartaoContaId: null,
    formaPagamentoId: null,
    data: hojeISO(),
    competencia: competenciaAtual(),
    totalParcelas: '1',
    valorParcela: null,
    acertoEixo: null,
    quemPaga: PADRAO_DA_CASA,
    ...SEM_MOEDA,
  };
  if (!pre) return base;
  return { ...base, ...pre, descricao: pre.descricao, competencia: competenciaDaData(pre.data) };
}

type Props = {
  // Conta recorrente já escolhida ao abrir (porta de entrada das fixas).
  preVinculo?: { id: number; competencia: string } | null;
  // Valores vindos de fora (linha do extrato ou comprovante). Lidos uma vez, ao montar.
  preValores?: PreValoresDespesa | PreValoresDeNota | null;
  aoSalvar: (compra: Compra) => void;
  // Vindo da importação de extrato: os leitores são de bancos brasileiros, então só casas em reais.
  soCasasEmReais?: boolean;
};

export function NovaDespesa({ preVinculo = null, preValores = null, aoSalvar, soCasasEmReais = false }: Props) {
  const { user } = useAuth();
  // ref: o reset do foco não pode depender da identidade do objeto, senão
  // cada render do pai apagaria o que a pessoa digitou
  const pre = useRef(preValores).current;
  const [values, setValues] = useState<CompraFormValues>(() => valoresIniciais(pre));
  const [casas, setCasas] = useState<CasaDashboard[]>([]);
  const [membros, setMembros] = useState<MembroCasa[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [cartoes, setCartoes] = useState<CartaoConta[]>([]);
  const [formas, setFormas] = useState<FormaPagamento[]>([]);
  const [salvando, setSalvando] = useState(false);
  // idempotência: a mesma chave em toda tentativa de salvar estes dados
  const chaveDeEnvio = useRef(new ChaveDeEnvio()).current;
  const [vinculo, setVinculo] = useState<OcorrenciaRecorrente | null>(null);
  // compra paga por mais de um meio (não vale com conta recorrente, outra moeda ou linha do extrato)
  const [variosMeios, setVariosMeios] = useState(false);
  const [totalDaCompra, setTotalDaCompra] = useState<number | null>(null);
  const [meios, setMeios] = useState<MeioRascunho[]>([meioVazio(), meioVazio()]);
  // O que já foi digitado passa de um modo para o outro: o valor vira o total e o meio de
  // pagamento vira o primeiro meio; ao voltar, o total vira o valor à vista.
  function alternarMeios() {
    chaveDeEnvio.renovar();
    if (!variosMeios) {
      const r = paraVariosMeios(values, totalDaCompra, meios);
      setTotalDaCompra(r.total);
      setMeios(r.meios);
    } else {
      setValues(paraUmMeio(values, totalDaCompra, meios));
    }
    setVariosMeios(!variosMeios);
  }

  // Muda a cada foco para remontar o VinculoRecorrencia (estado inicial).
  const [chaveFormulario, setChaveFormulario] = useState(0);

  // A tela fica montada entre navegações — sem o reset, reabrir o formulário
  // mostraria o que foi digitado na última vez.
  useFocusEffect(
    useCallback(() => {
      setValues(valoresIniciais(pre));
      chaveDeEnvio.renovar();
      setVinculo(null);
      setVariosMeios(false);
      setTotalDaCompra(null);
      setMeios([meioVazio(), meioVazio()]);
      setChaveFormulario((k) => k + 1);
    }, [pre, chaveDeEnvio])
  );

  // Ao escolher a conta recorrente: casa e pessoa se ajustam ao contrato
  // (da casa: fixa a casa; pessoal: fixa a pessoa dona), a categoria passa a
  // ser a da conta e descrição e valor são completados se estiverem vazios.
  const aoVincular = useCallback((o: OcorrenciaRecorrente | null) => {
    setVinculo(o);
    if (!o) return;
    setVariosMeios(false);
    setValues((v) => {
      // contrato em outra moeda: herda a moeda (só à vista); o valor em reais vem da cotação
      const moeda = moedaDoContrato(o, v, v.valorParcela);
      return {
        ...v,
        ...ajusteDeEscopo(o, v),
        categoriaId: o.categoriaOuOrigemId,
        descricao: v.descricao.trim() ? v.descricao : o.descricao,
        ...(moeda ? { ...moeda, totalParcelas: '1' } : { valorParcela: v.valorParcela ?? o.valorEsperado }),
      };
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      getDashboard(competenciaAtual()).then((d) => setCasas(soCasasEmReais ? d.casas.filter((c) => (c.moeda ?? 'BRL') === 'BRL') : d.casas)).catch(() => {});
      getCategorias(true).then(setCategorias).catch(() => {});
      getCartoesContas(true, { comCarteiras: true }).then(setCartoes).catch(() => {});
      getFormasPagamento(true).then(setFormas).catch(() => {});
    }, [])
  );

  useEffect(() => {
    // já vem escolhida a única opção ou a casa principal do Perfil
    if (values.casaId !== null) return;
    const inicial = casaInicial(casas, user?.casa_principal_id);
    if (inicial !== null) setValues((v) => ({ ...v, casaId: inicial }));
  }, [casas, values.casaId, user?.casa_principal_id]);

  useEffect(() => {
    if (values.casaId == null) {
      setMembros([]);
      return;
    }
    getMembros(values.casaId).then(setMembros).catch(() => setMembros([]));
  }, [values.casaId]);

  // Conta da casa sem pessoa escolhida: pré-seleciona quem está usando, se
  // for membro da casa (como fazia a antiga tela de registrar pagamento).
  useEffect(() => {
    if (!vinculo || vinculo.casaId === null || values.pessoaId !== null || membros.length === 0) return;
    const eu = membros.find((m) => m.pessoa_id === Number(user?.id));
    if (eu) setValues((v) => ({ ...v, pessoaId: eu.pessoa_id }));
  }, [vinculo, values.pessoaId, membros, user?.id]);

  // Conta pessoal: a pessoa é sempre a dona do contrato (o formulário zera a
  // pessoa ao trocar de casa; aqui ela volta).
  useEffect(() => {
    if (vinculo && vinculo.casaId === null && vinculo.pessoaId !== null && values.pessoaId !== vinculo.pessoaId) {
      setValues((v) => ({ ...v, pessoaId: vinculo.pessoaId }));
    }
  }, [vinculo, values.pessoaId]);

  // undefined = escolha de quem paga incompleta
  const casaAtual = casas.find((c) => c.id === values.casaId);
  const usaRateio = casaAtual?.usa_custeio !== false && casaAtual?.pessoal !== true;
  const pagadores = pagadoresParaApi(values.quemPaga, membros.map((m) => m.pessoa_id));

  const podeSalvar =
    (!usaRateio || pagadores !== undefined) &&
    values.casaId != null &&
    values.pessoaId != null &&
    values.categoriaId != null &&
    values.data !== '' &&
    (variosMeios ? erroDosMeios(totalDaCompra, meios) === null : values.valorParcela != null) &&
    !salvando;

  // em dinheiro, a conta vazia é a carteira: não herda a do contrato
  const emDinheiro = formas.find((f) => f.id === values.formaPagamentoId)?.usa_carteira === true;

  const moedaDaCarteira = useMoedaDaCasa(values.casaId);
  // fora do recorte da primeira versão: conta recorrente, outra moeda e despesa vinda do extrato
  const podeVariosMeios = !vinculo && !values.moedaOriginal && pre == null;

  async function salvarEmVariosMeios() {
    if (values.casaId == null || values.pessoaId == null || values.categoriaId == null || totalDaCompra == null) return;
    setSalvando(true);
    try {
      const dados = {
        casa_id: values.casaId,
        pessoa_id: values.pessoaId,
        categoria_id: values.categoriaId,
        descricao: values.descricao.trim() || null,
        data: values.data,
        competencia: values.competencia,
        acerto_eixo: values.acertoEixo,
        ...(usaRateio && pagadores ? { pagadores } : {}),
        total: totalDaCompra,
        meios: meiosParaApi(totalDaCompra, meios),
      };
      const r = await createCompraEmGrupo(dados, chaveDeEnvio.obter(dados));
      chaveDeEnvio.renovar();
      aoSalvar(r.partes[0]);
    } catch (e: unknown) {
      notificar('Erro', mensagemDeErroAoSalvar(e));
    } finally {
      setSalvando(false);
    }
  }

  async function salvar() {
    if (variosMeios) return salvarEmVariosMeios();
    if (values.casaId == null || values.pessoaId == null || values.categoriaId == null) return;
    if (!values.data || values.valorParcela == null) return;

    setSalvando(true);
    try {
      const dados = {
        casa_id: values.casaId,
        pessoa_id: values.pessoaId,
        categoria_id: values.categoriaId,
        descricao: values.descricao.trim() || null,
        // Vinculado e sem cartão escolhido: omite a chave para o backend
        // herdar o cartão/conta padrão da conta recorrente.
        ...(vinculo && values.cartaoContaId === null && !emDinheiro ? {} : { cartao_conta_id: values.cartaoContaId }),
        forma_pagamento_id: values.formaPagamentoId,
        data: values.data,
        competencia: values.competencia,
        total_parcelas: Number(values.totalParcelas) || 1,
        valor_parcela: values.valorParcela,
        acerto_eixo: values.acertoEixo,
        ...(usaRateio && pagadores ? { pagadores } : {}),
        ...moedaParaApi(values),
        ...(vinculo ? { despesa_fixa_id: vinculo.id, competencia_referencia: vinculo.competencia } : {}),
      };
      const compra = await createCompra(dados, chaveDeEnvio.obter(dados));
      chaveDeEnvio.renovar();
      const negativo = emDinheiro ? await saldoNegativoDaCarteira(compra.cartao_conta_id) : null;
      if (negativo !== null) notificar('Carteira negativa', `Saldo: ${formatCurrency(negativo, moedaDaCarteira)}. ${AVISO_SALDO_NEGATIVO}`);
      aoSalvar(compra);
    } catch (e: unknown) {
      notificar('Erro', mensagemDeErroAoSalvar(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {/* A pergunta vem antes: escolher a conta já preenche casa, pessoa,
            categoria, descrição e valor do formulário abaixo. */}
        <VinculoRecorrencia
          key={chaveFormulario}
          tipo="despesa"
          casaId={values.casaId}
          pessoaId={values.pessoaId}
          descricao={values.descricao}
          valor={values.valorParcela}
          selecionada={vinculo}
          onChange={aoVincular}
          preSelecao={preVinculo}
          casas={casas}
        />

        <CompraForm
          values={values}
          onChange={setValues}
          casas={casas}
          membros={membros}
          categorias={categorias}
          cartoes={cartoes}
          formas={formas}
          nova
          semMeio={variosMeios}
          aposPagamento={
            <>
              {variosMeios && (
                <MeiosDaCompra
                  total={totalDaCompra}
                  onTotalChange={setTotalDaCompra}
                  meios={meios}
                  onChange={setMeios}
                  cartoes={cartoes}
                  formas={formas}
                  moeda={moedaDaCarteira}
                  erro={erroDosMeios(totalDaCompra, meios)}
                />
              )}
              {podeVariosMeios && (
                <Pressable onPress={alternarMeios}>
                  <Text style={styles.link}>{variosMeios ? 'Pagar com um meio só' : 'Pagar com mais de um meio'}</Text>
                </Pressable>
              )}
            </>
          }
        />
        {vinculo && values.cartaoContaId === null && !emDinheiro && (
          <Text style={styles.hint}>Sem cartão/conta escolhido, vale o padrão da conta recorrente.</Text>
        )}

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
  hint:              { fontSize: 13, color: '#777' },
  link:              { color: '#1565c0', fontSize: 14 },
  botao:             { backgroundColor: '#1565c0', borderRadius: 8, padding: 14, alignItems: 'center', marginTop: 16 },
  botaoDesabilitado: { opacity: 0.5 },
  botaoTexto:        { color: '#fff', fontWeight: '600', fontSize: 15 },
});
