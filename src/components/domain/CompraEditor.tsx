import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { deleteCompra, getCompra, getParcelasCompra, updateCompra } from '@/src/services/api/compras';
import { getCategorias } from '@/src/services/api/categorias';
import { getFormasPagamento } from '@/src/services/api/formasPagamento';
import { getCartoesContas, saldoNegativoDaCarteira } from '@/src/services/api/cartoesContas';
import { AVISO_SALDO_NEGATIVO } from '@/src/utils/carteira';
import { getMembros } from '@/src/services/api/casas';
import { getDashboard } from '@/src/services/api/dashboard';
import { CompraForm, type CompraFormValues } from '@/src/components/domain/CompraForm';
import { VinculoRecorrencia } from '@/src/components/domain/VinculoRecorrencia';
import { JuntarComOutraDespesa } from '@/src/components/domain/JuntarComOutraDespesa';
import { ConjuntoEditor } from '@/src/components/domain/ConjuntoEditor';
import { ComprovantesDaDespesa } from '@/src/components/domain/ComprovantesDaDespesa';
import { DedutivelDaDespesa } from '@/src/components/domain/DedutivelDaDespesa';
import { EstornoDaDespesa } from '@/src/components/domain/EstornoDaDespesa';
import { EstornoSalvo } from '@/src/components/domain/EstornoSalvo';
import { ParcelasCanceladas } from '@/src/components/domain/ParcelasCanceladas';
import { ehEstorno } from '@/src/utils/estorno';
import { mensagemDeExclusao } from '@/src/utils/acaoDaDespesa';
import type { MarcacaoAtual } from '@/src/components/domain/MarcacaoFiscal';
import { ajusteDeEscopo, type OcorrenciaRecorrente } from '@/src/utils/vinculoRecorrencia';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { competenciaAtual } from '@/src/utils/competencia';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { moedaParaApi } from '@/src/utils/moeda';
import { pagadoresParaApi, quemPagaDaCompra } from '@/src/utils/quemPaga';
import { cores, raio } from '@/src/theme/tokens';
import { jornadaFiscalAtiva } from '@/src/utils/recursos';
import type { CartaoConta, CasaDashboard, Categoria, Compra, FormaPagamento, MembroCasa, Parcela } from '@/src/types';
import { useMoedaDaCasa } from '@/src/context/MoedasContext';

export type Props = {
  id: number;
  /** Chamado depois de salvar ou excluir. Quem usa decide: voltar ou fechar o painel. */
  onSalvo: () => void;
  /** A compra carregada — a tela cheia usa para escrever o título do header. */
  onCarregado?: (compra: Compra) => void;
};

// Edição de compra usada em dois contextos: tela cheia (gastos/[id]) e
// painel lateral do master-detail (gastos/index no desktop). O que muda
// entre eles é só o que acontece ao salvar, daí `onSalvo` vir de fora.
function CompraEditorSimples({ id, onSalvo, onCarregado }: Props) {
  const [values, setValues] = useState<CompraFormValues | null>(null);
  const moedaDaCasa = useMoedaDaCasa(values?.casaId);
  const [parcelas, setParcelas] = useState<Parcela[]>([]);
  // como veio do servidor: é o que diz se há estorno (ou se esta é um)
  const [salva, setSalva] = useState<Compra | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Vínculo com despesa fixa: o PUT remove o vínculo se os campos forem
  // omitidos, então precisam ser repassados no salvar. Começa com o vínculo
  // salvo e só muda quando a pessoa escolhe outra conta ou desliga a
  // pergunta (se a ocorrência salva não aparecer na lista, nada se perde).
  const [vinculo, setVinculo] = useState<{
    despesa_fixa_id: number | null;
    competencia_referencia: string | null;
  }>({ despesa_fixa_id: null, competencia_referencia: null });
  // Cópia síncrona do vínculo, lida dentro do callback do seletor.
  const vinculoRef = useRef(vinculo);
  // A ocorrência escolhida no seletor (para mostrar e ajustar o formulário).
  const [ocorrencia, setOcorrencia] = useState<OcorrenciaRecorrente | null>(null);
  // Vínculo salvo, para o seletor abrir já com ele escolhido.
  const [preVinculo, setPreVinculo] = useState<{ id: number; competencia: string } | null>(null);

  const [casas, setCasas] = useState<CasaDashboard[]>([]);
  const [membros, setMembros] = useState<MembroCasa[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [cartoes, setCartoes] = useState<CartaoConta[]>([]);
  const [formas, setFormas] = useState<FormaPagamento[]>([]);
  const [salvando, setSalvando] = useState(false);
  // Dedutível do IR (C4): decisão própria, que não passa pelo Salvar da despesa
  const [fiscal, setFiscal] = useState<MarcacaoAtual>({ fiscal_status: null, natureza_fiscal_id: null, beneficiario_id: null });

  // Busca por id (o componente é reaproveitado entre compras — no painel
  // lateral trocar de linha só muda o id, sem remontar).
  const carregar = useCallback(() => {
    if (!id) return;
    setValues(null);
    setError(null);
    Promise.all([getCompra(id), getParcelasCompra(id)])
      .then(([compra, parcelasResp]) => {
        setSalva(compra);
        setValues({
          casaId: compra.casa_id,
          pessoaId: compra.pessoa_id,
          categoriaId: compra.categoria_id,
          descricao: compra.descricao ?? '',
          cartaoContaId: compra.cartao_conta_id ?? null,
          formaPagamentoId: compra.forma_pagamento_id,
          data: compra.data ? compra.data.slice(0, 10) : '',
          competencia: compra.competencia || competenciaAtual(),
          totalParcelas: String(compra.total_parcelas ?? 1),
          valorParcela: compra.valor_parcela,
          acertoEixo: compra.acerto_eixo ?? null,
          quemPaga: quemPagaDaCompra(compra.pagadores),
          // outra moeda (P2b)
          moedaOriginal: compra.moeda_original ?? null,
          valorOriginal: compra.valor_original ?? null,
          conversao: compra.conversao ?? null,
          conversaoFonte: compra.conversao_fonte ?? null,
        });
        setParcelas(parcelasResp);
        setFiscal({
          fiscal_status: compra.fiscal_status ?? null,
          natureza_fiscal_id: compra.natureza_fiscal_id ?? null,
          beneficiario_id: compra.beneficiario_id ?? null,
        });
        const salvo = {
          despesa_fixa_id: compra.despesa_fixa_id ?? null,
          competencia_referencia: compra.competencia_referencia ?? null,
        };
        vinculoRef.current = salvo;
        setVinculo(salvo);
        setOcorrencia(null);
        setPreVinculo(
          compra.despesa_fixa_id != null && compra.competencia_referencia
            ? { id: compra.despesa_fixa_id, competencia: compra.competencia_referencia }
            : null
        );
        onCarregado?.(compra);
      })
      .catch((e: Error) => setError(e.message));
    // onCarregado fica de fora: quem passa costuma recriar a função a cada
    // render, e incluí-la refaria o fetch em loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // No painel lateral o id muda sem a tela reganhar foco, então o efeito de
  // foco sozinho não basta.
  useEffect(carregar, [carregar]);
  useFocusEffect(carregar);

  useFocusEffect(
    useCallback(() => {
      getDashboard(competenciaAtual()).then((d) => setCasas(d.casas)).catch(() => {});
      getCategorias(true).then(setCategorias).catch(() => {});
      getCartoesContas(true, { comCarteiras: true }).then(setCartoes).catch(() => {});
      getFormasPagamento(true).then(setFormas).catch(() => {});
    }, [])
  );

  useEffect(() => {
    if (values?.casaId == null) {
      setMembros([]);
      return;
    }
    getMembros(values.casaId).then(setMembros).catch(() => setMembros([]));
  }, [values?.casaId]);

  // Trocar ou remover o vínculo (Fase 1, item G). Escolher uma conta ajusta
  // casa e pessoa ao contrato e usa a categoria dela; descrição e valor já
  // existentes não são tocados. null = a pessoa desligou a pergunta.
  const aoVincular = useCallback((o: OcorrenciaRecorrente | null) => {
    setOcorrencia(o);
    // O seletor reencontrou o vínculo já salvo ao abrir: só marca, sem mexer
    // no formulário (a pessoa pode ter mudado a categoria depois de lançar).
    const atual = vinculoRef.current;
    if (o && atual.despesa_fixa_id === o.id && atual.competencia_referencia === o.competencia) return;
    const novo = o
      ? { despesa_fixa_id: o.id, competencia_referencia: o.competencia }
      : { despesa_fixa_id: null, competencia_referencia: null };
    vinculoRef.current = novo;
    setVinculo(novo);
    if (!o) return;
    setValues((v) => v && ({
      ...v,
      ...ajusteDeEscopo(o, v),
      categoriaId: o.categoriaOuOrigemId,
      descricao: v.descricao.trim() ? v.descricao : o.descricao,
      valorParcela: v.valorParcela ?? o.valorEsperado,
    }));
  }, []);

  // Conta pessoal: a pessoa é sempre a dona do contrato.
  useEffect(() => {
    if (ocorrencia && ocorrencia.casaId === null && ocorrencia.pessoaId !== null && values && values.pessoaId !== ocorrencia.pessoaId) {
      setValues((v) => v && { ...v, pessoaId: ocorrencia.pessoaId });
    }
  }, [ocorrencia, values]);

  // undefined = escolha de quem paga incompleta
  const casaAtual = casas.find((c) => c.id === values?.casaId);
  const usaRateio = casaAtual?.usa_custeio !== false && casaAtual?.pessoal !== true;
  const pagadores = values == null ? undefined : pagadoresParaApi(values.quemPaga, membros.map((m) => m.pessoa_id));

  // com estorno ativo o backend não deixa alterar a despesa
  const temEstorno = (salva?.estornos?.length ?? 0) > 0;

  const temCanceladas = (salva?.parcelas_canceladas ?? 0) > 0;

  const podeSalvar =
    !temEstorno &&
    !temCanceladas &&
    (!usaRateio || pagadores !== undefined) &&
    values != null &&
    values.casaId != null &&
    values.pessoaId != null &&
    values.categoriaId != null &&
    values.data !== '' &&
    values.valorParcela != null &&
    !salvando;

  async function salvar() {
    if (values == null || values.casaId == null || values.pessoaId == null || values.categoriaId == null) return;
    if (!values.data || values.valorParcela == null) return;

    setSalvando(true);
    try {
      const atualizada = await updateCompra(id, {
        casa_id: values.casaId,
        pessoa_id: values.pessoaId,
        categoria_id: values.categoriaId,
        descricao: values.descricao.trim() || null,
        cartao_conta_id: values.cartaoContaId,
        forma_pagamento_id: values.formaPagamentoId,
        data: values.data,
        competencia: values.competencia,
        total_parcelas: Number(values.totalParcelas) || 1,
        valor_parcela: values.valorParcela,
        despesa_fixa_id: vinculo.despesa_fixa_id,
        competencia_referencia: vinculo.competencia_referencia,
        acerto_eixo: values.acertoEixo,
        // casa sem rateio: não mexe no que houver
        ...(usaRateio ? { pagadores } : {}),
        // sempre explícito aqui: este app conhece os campos (null limpa)
        ...moedaParaApi(values),
      });
      const emDinheiro = formas.find((f) => f.id === values.formaPagamentoId)?.usa_carteira === true;
      const negativo = emDinheiro ? await saldoNegativoDaCarteira(atualizada.cartao_conta_id) : null;
      if (negativo !== null) notificar('Carteira negativa', `Saldo: ${formatCurrency(negativo, moedaDaCasa)}. ${AVISO_SALDO_NEGATIVO}`);
      onSalvo();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  function confirmarExcluir() {
    const mensagem = mensagemDeExclusao({
      descricao: salva?.descricao ?? null, emAcerto: salva?.em_acerto === true, acertoEm: salva?.acerto_em ?? null, grupoPartes: 0,
    });
    confirmar(
      { titulo: 'Excluir despesa', mensagem, textoConfirmar: 'Excluir' },
      () => {
        deleteCompra(id)
          .then(onSalvo)
          .catch((e: Error) => notificar('Erro', e.message));
      }
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.erro}>{error}</Text>
        <Pressable onPress={carregar} style={styles.retry}>
          <Text style={styles.retryTexto}>Tentar novamente</Text>
        </Pressable>
      </View>
    );
  }

  if (values == null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  // Um estorno não se edita: tem a própria tela.
  if (salva && ehEstorno(salva)) {
    return (
      <EstornoSalvo compra={salva} parcelas={parcelas} moeda={moedaDaCasa} onExcluido={onSalvo} onMudou={carregar}>
        {values.casaId != null && <ComprovantesDaDespesa compraId={id} casaId={values.casaId} />}
      </EstornoSalvo>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <VinculoRecorrencia
          key={id}
          tipo="despesa"
          casaId={values.casaId}
          pessoaId={values.pessoaId}
          descricao={values.descricao}
          valor={values.valorParcela}
          selecionada={ocorrencia}
          onChange={aoVincular}
          preSelecao={preVinculo}
          casas={casas}
        />
        {/* Vínculo salvo que o seletor não encontrou na lista: continua
            valendo até a pessoa escolher outra conta ou desligar. */}
        {vinculo.despesa_fixa_id != null && ocorrencia == null && (
          <Text style={styles.aviso}>
            Pagamento vinculado a uma conta recorrente
            {vinculo.competencia_referencia ? ` (competência ${vinculo.competencia_referencia})` : ''}.
          </Text>
        )}

        <CompraForm
          values={values}
          onChange={setValues}
          casas={casas}
          membros={membros}
          categorias={categorias}
          cartoes={cartoes}
          formas={formas}
          semCarteiraAntes={
            salva?.cartao_conta_id == null && formas.find((f) => f.id === salva?.forma_pagamento_id)?.usa_carteira === true
          }
        />

        {parcelas.length > 0 && (
          <>
            <Text style={styles.secaoTitulo}>Parcelas</Text>
            {parcelas.map((p) => (
              <View key={p.id} style={styles.parcelaItem}>
                <Text style={styles.parcelaTexto}>
                  {`Parcela ${p.numero_parcela}/${parcelas.length} — ${formatCurrency(p.valor, moedaDaCasa)} — ${formatDate(p.data_caixa)}`}
                </Text>
                {p.fatura_mes_referencia && (
                  <Text style={styles.parcelaFatura}>Fatura {p.fatura_mes_referencia}</Text>
                )}
              </View>
            ))}
          </>
        )}

        {salva && <ParcelasCanceladas compra={salva} parcelas={parcelas} moeda={moedaDaCasa} onMudou={carregar} />}

        {salva && <EstornoDaDespesa compra={salva} moeda={moedaDaCasa} cartoes={cartoes} onMudou={carregar} />}

        {/* Só a despesa comum, ainda não acertada e sem estorno, pode ser juntada (o back confere o resto) */}
        {salva && salva.pode_editar && !temEstorno && !temCanceladas && !salva.moeda_original && !(salva.em_acerto) && (
          <JuntarComOutraDespesa compra={salva} moeda={moedaDaCasa} onJuntado={onSalvo} />
        )}

        {/* Comprovantes não dependem do formulário: anexar e ver valem na hora */}
        {values.casaId != null && <ComprovantesDaDespesa compraId={id} casaId={values.casaId} />}
        {jornadaFiscalAtiva && values.casaId != null && (
          <DedutivelDaDespesa compraId={id} casaId={values.casaId} categoriaId={values.categoriaId} inicial={fiscal} membros={membros} />
        )}

        <Text style={styles.aviso}>
          {temEstorno
            ? 'Há estorno registrado: para alterar esta despesa, exclua o estorno antes.'
            : temCanceladas
              ? 'Há parcelas canceladas: para alterar esta despesa, desfaça o cancelamento antes.'
              : 'Ao salvar, todas as parcelas desta despesa são apagadas e recriadas.'}
        </Text>

        <Pressable
          style={[styles.botao, !podeSalvar && styles.botaoDesabilitado]}
          onPress={salvar}
          disabled={!podeSalvar}
        >
          {salvando
            ? <ActivityIndicator color={cores.textoInverso} />
            : <Text style={styles.botaoTexto}>Salvar</Text>
          }
        </Pressable>

        {salva?.pode_editar && !temEstorno && (
          <Pressable style={styles.excluir} onPress={confirmarExcluir} disabled={salvando} accessibilityRole="button">
            <Text style={styles.excluirTexto}>Excluir despesa</Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex:              { flex: 1 },
  center:            { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  container:         { padding: 24, gap: 12 },

  secaoTitulo:       { fontSize: 14, fontWeight: '600', color: cores.textoMedio, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 16 },
  parcelaItem:       { backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 10 },
  parcelaTexto:      { fontSize: 13, color: cores.textoForte },
  parcelaFatura:     { fontSize: 12, color: cores.textoSuave, marginTop: 2 },

  aviso:             { fontSize: 12, color: cores.textoSuave, marginTop: 12, fontStyle: 'italic' },

  botao:             { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center', marginTop: 4 },
  botaoDesabilitado: { opacity: 0.5 },
  excluir:           { padding: 12, alignItems: 'center' },
  excluirTexto:      { color: cores.negativo, fontSize: 15 },
  botaoTexto:        { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },

  erro:              { color: cores.negativo, textAlign: 'center', padding: 16 },
  retry:             { padding: 10 },
  retryTexto:        { color: cores.primaria },
});

// Compra paga por mais de um meio abre a tela do conjunto; as demais, a edição de sempre.
export function CompraEditor(props: Props) {
  const [grupoId, setGrupoId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let atual = true;
    setGrupoId(undefined);
    getCompra(props.id)
      .then((c) => atual && setGrupoId(c.grupo_id && (c.grupo_partes ?? 0) >= 2 ? c.grupo_id : null))
      .catch(() => atual && setGrupoId(null));
    return () => { atual = false; };
  }, [props.id]);
  if (grupoId === undefined) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }
  return grupoId ? <ConjuntoEditor grupoId={grupoId} {...props} /> : <CompraEditorSimples {...props} />;
}
