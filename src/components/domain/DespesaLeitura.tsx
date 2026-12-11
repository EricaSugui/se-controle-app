import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { deleteCompra, deleteCompraEmGrupo, getCompra, getParcelasCompra } from '@/src/services/api/compras';
import { getFormasPagamento } from '@/src/services/api/formasPagamento';
import { getCartoesContas } from '@/src/services/api/cartoesContas';
import { getCasas, getMembros } from '@/src/services/api/casas';
import { ComprovantesDaDespesa } from '@/src/components/domain/ComprovantesDaDespesa';
import { DedutivelDaDespesa } from '@/src/components/domain/DedutivelDaDespesa';
import { EstornoDaDespesa } from '@/src/components/domain/EstornoDaDespesa';
import { ParcelasCanceladas } from '@/src/components/domain/ParcelasCanceladas';
import { MarcaRecorrencia } from '@/src/components/ui/MarcaRecorrencia';
import { CurrencyInput } from '@/src/components/ui/CurrencyInput';
import { useMoedaDaCasa } from '@/src/context/MoedasContext';
import { acaoDeEdicao, mensagemDeExclusao } from '@/src/utils/acaoDaDespesa';
import { corrigirValorDaDespesa } from '@/src/utils/corrigirValorDaDespesa';
import { ChaveDeEnvio } from '@/src/utils/chaveDeEnvio';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { ehEstorno } from '@/src/utils/estorno';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { nomeCasa } from '@/src/utils/casas';
import { rotuloMoedaDaApi } from '@/src/utils/linhaDespesa';
import { jornadaFiscalAtiva } from '@/src/utils/recursos';
import { cores, raio } from '@/src/theme/tokens';
import type { CartaoConta, Casa, Compra, FormaPagamento, MembroCasa, Parcela } from '@/src/types';

export type Props = {
  id: number;
  /** Editar leva ao formulário: tela cheia ou o painel ao lado, quem usa decide. */
  onEditar: (id: number) => void;
  /** Depois de excluir ou corrigir o valor (a despesa antiga deixa de valer). */
  onFim: () => void;
  /** A compra carregada: a tela cheia usa para o título. */
  onCarregado?: (compra: Compra) => void;
  /** Abre já com o campo de corrigir valor (link "Corrigir valor" da lista). */
  corrigir?: boolean;
};

// Página de leitura da despesa: tudo o que o app sabe dela, sem formulário.
// Estorno e comprovante se fazem daqui mesmo. Plano: docs/planos/detalhe-da-despesa.md.
export function DespesaLeitura({ id, onEditar, onFim, onCarregado, corrigir = false }: Props) {
  const [compra, setCompra] = useState<Compra | null>(null);
  const [parcelas, setParcelas] = useState<Parcela[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [formas, setFormas] = useState<FormaPagamento[]>([]);
  const [cartoes, setCartoes] = useState<CartaoConta[]>([]);
  const [casas, setCasas] = useState<Casa[]>([]);
  const [membros, setMembros] = useState<MembroCasa[]>([]);
  const moeda = useMoedaDaCasa(compra?.casa_id);

  const carregar = useCallback(() => {
    if (!id) return;
    setErro(null);
    Promise.all([getCompra(id), getParcelasCompra(id)])
      .then(([c, p]) => {
        setCompra(c);
        setParcelas(p);
        onCarregado?.(c);
      })
      .catch((e: Error) => setErro(e.message));
    // onCarregado fica de fora: quem passa costuma recriar a função a cada render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // no painel o id muda sem a tela reganhar foco
  useEffect(() => {
    setCompra(null);
    carregar();
  }, [carregar]);
  useFocusEffect(carregar);

  useFocusEffect(
    useCallback(() => {
      getFormasPagamento(true).then(setFormas).catch(() => {});
      getCartoesContas(true, { comCarteiras: true }).then(setCartoes).catch(() => {});
      getCasas().then(setCasas).catch(() => {});
    }, [])
  );

  const casaId = compra?.casa_id ?? null;
  useEffect(() => {
    if (casaId == null) return;
    getMembros(casaId).then(setMembros).catch(() => setMembros([]));
  }, [casaId]);

  if (erro) {
    return (
      <View style={styles.center}>
        <Text style={styles.erro}>{erro}</Text>
        <Pressable onPress={carregar} style={styles.retry}>
          <Text style={styles.retryTexto}>Tentar novamente</Text>
        </Pressable>
      </View>
    );
  }
  if (compra == null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const estorno = ehEstorno(compra);
  const partes = compra.grupo_id && (compra.grupo_partes ?? 0) >= 2 ? compra.grupo_partes ?? 0 : 0;
  const valorTotal = compra.valor_total != null ? Number(compra.valor_total) : compra.valor_parcela * compra.total_parcelas;
  const acao = acaoDeEdicao({
    podeEditar: compra.pode_editar,
    emAcerto: compra.em_acerto === true,
    totalParcelas: compra.total_parcelas,
    moedaOriginal: compra.moeda_original ?? null,
    ehEstorno: estorno,
    canceladas: compra.parcelas_canceladas ?? 0,
  });
  const forma = formas.find((f) => f.id === compra.forma_pagamento_id);
  const casa = casas.find((c) => c.id === compra.casa_id);
  const temEstorno = (compra.estornos?.length ?? 0) > 0;

  function excluir() {
    const c = compra!;
    confirmar(
      {
        titulo: 'Excluir despesa',
        mensagem: mensagemDeExclusao({ descricao: c.descricao, emAcerto: c.em_acerto === true, acertoEm: c.acerto_em ?? null, grupoPartes: partes }),
        textoConfirmar: 'Excluir',
      },
      () => {
        (partes >= 2 && c.grupo_id ? deleteCompraEmGrupo(c.grupo_id) : deleteCompra(c.id))
          .then(onFim)
          .catch((e: Error) => notificar('Erro', e.message));
      }
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Cabeçalho */}
      <View style={styles.cabecalho}>
        <Text style={styles.titulo}>{compra.descricao || compra.categoria_nome || 'Despesa'}</Text>
        <Text style={[styles.valor, { color: valorTotal < 0 ? cores.positivo : cores.negativo }]}>{formatCurrency(valorTotal, moeda)}</Text>
        <Text style={styles.subtitulo}>{[compra.categoria_nome, compra.pessoa_nome].filter(Boolean).join(' · ')}</Text>
        <View style={styles.marcas}>
          {compra.despesa_fixa_id != null && (
            <MarcaRecorrencia tipo="despesa" referencia={compra.competencia_referencia ?? null} competencia={compra.competencia} />
          )}
          {compra.em_acerto && (
            <Text style={styles.marca}>{compra.acerto_em ? `Acertada em ${formatDate(compra.acerto_em)}` : 'Já acertada'}</Text>
          )}
          {estorno && <Text style={styles.marca}>{compra.estorno_a_identificar ? 'Estorno a identificar' : 'Estorno'}</Text>}
        </View>
      </View>

      {/* Ações */}
      <View style={styles.acoes}>
        {acao.tipo === 'editar' && (
          <Pressable style={[styles.botao, styles.botaoPrimario]} onPress={() => onEditar(compra.id)} accessibilityRole="button">
            <Text style={[styles.botaoTexto, { color: cores.textoInverso }]}>Editar</Text>
          </Pressable>
        )}
        {compra.pode_editar && !temEstorno && (
          <Pressable style={[styles.botao, styles.botaoSecundario]} onPress={excluir} accessibilityRole="button">
            <Text style={[styles.botaoTexto, { color: cores.negativo }]}>Excluir</Text>
          </Pressable>
        )}
      </View>
      {acao.tipo === 'nenhuma' && <Text style={styles.motivo}>{acao.motivo}</Text>}
      {acao.tipo === 'editar' && temEstorno && (
        <Text style={styles.motivo}>Há estorno registrado: para alterar ou excluir, exclua o estorno antes.</Text>
      )}
      {acao.tipo === 'corrigir' && (
        <CorrigirValor compra={compra} moeda={moeda} abertoDeInicio={corrigir} temEstorno={temEstorno} onCorrigido={onFim} />
      )}

      {estorno && compra.estorno_de_id != null && (
        <Pressable onPress={() => router.push({ pathname: '/(app)/despesas/[id]', params: { id: compra.estorno_de_id! } })}>
          <Text style={styles.link}>Ver a compra de origem</Text>
        </Pressable>
      )}

      <Secao titulo="Pagamento">
        <Linha rotulo="Forma" valor={forma?.nome ?? '—'} />
        <Linha rotulo="Conta ou cartão" valor={compra.cartao_conta_nome ?? '—'} />
        <Linha
          rotulo="Como"
          valor={compra.total_parcelas > 1 ? `${compra.total_parcelas}x de ${formatCurrency(compra.valor_parcela, moeda)}` : 'À vista'}
        />
        {rotuloMoedaDaApi(compra) && <Linha rotulo="Em outra moeda" valor={rotuloMoedaDaApi(compra)!} />}
        {parcelas.length > 0 && (
          <View style={styles.parcelas}>
            {parcelas.map((p) => (
              <View key={p.id} style={styles.parcela}>
                <Text style={styles.parcelaTexto}>
                  {parcelas.length > 1 ? `${p.numero_parcela}/${parcelas.length} · ` : ''}
                  {formatCurrency(p.valor, moeda)} · sai em {formatDate(p.data_caixa)}
                </Text>
                {p.fatura_mes_referencia && <Text style={styles.parcelaFatura}>Fatura {p.fatura_mes_referencia}</Text>}
              </View>
            ))}
          </View>
        )}
        <ParcelasCanceladas compra={compra} parcelas={parcelas} moeda={moeda} onMudou={carregar} />
        {partes >= 2 && compra.partes_do_grupo && (
          <View style={styles.parcelas}>
            <Text style={styles.rotulo}>{`Paga por ${partes} meios`}</Text>
            {compra.partes_do_grupo.map((p) => (
              <Pressable
                key={p.id}
                disabled={p.id === compra.id}
                onPress={() => router.push({ pathname: '/(app)/despesas/[id]', params: { id: p.id } })}
                style={styles.parcela}
              >
                <Text style={[styles.parcelaTexto, p.id !== compra.id && styles.linkTexto]}>
                  {`${p.cartao_conta_nome ?? 'Sem conta'} · ${formatCurrency(p.valor, moeda)}${p.total_parcelas > 1 ? ` em ${p.total_parcelas}x` : ''}${p.id === compra.id ? ' (esta)' : ''}`}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </Secao>

      <Secao titulo="Quando">
        <Linha rotulo="Data" valor={formatDate(compra.data)} />
        <Linha rotulo="Competência" valor={compra.competencia} />
      </Secao>

      <Secao titulo="Casa e acerto">
        <Linha rotulo="Casa" valor={casa ? nomeCasa(casa) : '—'} />
        <Linha rotulo="Quem gastou" valor={compra.pessoa_nome ?? '—'} />
        <Linha rotulo="Quem paga" valor={textoQuemPaga(compra)} />
        <Linha
          rotulo="Entra no acerto"
          valor={compra.acerto_eixo === 'caixa' ? 'Pelo mês em que sai do caixa' : compra.acerto_eixo === 'competencia' ? 'Pelo mês da competência' : 'Como a casa combinou'}
        />
        <Linha
          rotulo="Acerto"
          valor={compra.em_acerto ? (compra.acerto_em ? `Entrou no acerto de ${formatDate(compra.acerto_em)}` : 'Já entrou num acerto') : 'Ainda não entrou'}
        />
      </Secao>

      <EstornoDaDespesa compra={compra} moeda={moeda} cartoes={cartoes} onMudou={carregar} />

      <ComprovantesDaDespesa compraId={compra.id} casaId={compra.casa_id} />

      {jornadaFiscalAtiva && !estorno && (
        <DedutivelDaDespesa
          compraId={compra.id}
          casaId={compra.casa_id}
          categoriaId={compra.categoria_id}
          inicial={{
            fiscal_status: compra.fiscal_status ?? null,
            natureza_fiscal_id: compra.natureza_fiscal_id ?? null,
            beneficiario_id: compra.beneficiario_id ?? null,
          }}
          membros={membros}
          grupoId={partes >= 2 ? compra.grupo_id : null}
        />
      )}

      <Secao titulo="Origem">
        {compra.despesa_fixa_id != null && (
          <Linha rotulo="Conta recorrente" valor={compra.competencia_referencia ? `Referente a ${compra.competencia_referencia}` : 'Sim'} />
        )}
        <Linha
          rotulo="Lançada"
          valor={[compra.lancado_por_nome && `por ${compra.lancado_por_nome}`, compra.created_at && `em ${formatDate(compra.created_at)}`].filter(Boolean).join(' ') || '—'}
        />
      </Secao>
    </ScrollView>
  );
}

function textoQuemPaga(c: Compra): string {
  const pagadores = c.pagadores ?? [];
  if (pagadores.length === 0) return 'Como a casa combinou';
  return pagadores
    .map((p) => (p.percentual != null && pagadores.length > 1 ? `${p.nome ?? 'Pessoa'} ${Number(p.percentual)}%` : p.nome ?? 'Pessoa'))
    .join(' · ');
}

function CorrigirValor({ compra, moeda, abertoDeInicio, temEstorno, onCorrigido }: {
  compra: Compra; moeda: string; abertoDeInicio: boolean; temEstorno: boolean; onCorrigido: () => void;
}) {
  const [aberto, setAberto] = useState(abertoDeInicio);
  const [valor, setValor] = useState<number | null>(compra.valor_parcela);
  const [enviando, setEnviando] = useState(false);
  const chave = useRef(new ChaveDeEnvio());

  if (temEstorno) {
    return <Text style={styles.motivo}>Há estorno registrado: para corrigir o valor, exclua o estorno antes.</Text>;
  }
  if (!aberto) {
    return (
      <View style={styles.bloco}>
        <Text style={styles.motivo}>Já entrou num acerto, então não se edita. O valor ainda pode ser corrigido.</Text>
        <Pressable onPress={() => setAberto(true)} accessibilityRole="button">
          <Text style={styles.link}>Corrigir valor</Text>
        </Pressable>
      </View>
    );
  }
  const mudou = valor != null && valor > 0 && valor !== Number(compra.valor_parcela);

  function enviar() {
    if (!mudou) return;
    confirmar(
      {
        titulo: 'Corrigir valor',
        mensagem: `A despesa de ${formatCurrency(compra.valor_parcela, moeda)} fica cancelada e entra outra de ${formatCurrency(valor!, moeda)}. O próximo acerto ajusta a diferença entre as pessoas.`,
        textoConfirmar: 'Corrigir',
      },
      async () => {
        setEnviando(true);
        try {
          await corrigirValorDaDespesa({ id: compra.id, acertada: true }, valor!, chave.current.obter({ id: compra.id, valor }));
          chave.current.renovar();
          onCorrigido();
        } catch (e: unknown) {
          notificar('Erro', (e as Error).message);
        } finally {
          setEnviando(false);
        }
      }
    );
  }

  return (
    <View style={styles.formCorrigir}>
      <Text style={styles.rotulo}>Valor certo</Text>
      <CurrencyInput value={valor} onChange={setValor} moeda={moeda} style={styles.input} />
      <Text style={styles.motivo}>A despesa já entrou num acerto: a antiga fica cancelada e entra outra com este valor.</Text>
      <View style={styles.acoes}>
        <Pressable style={[styles.botao, styles.botaoSecundario]} onPress={() => setAberto(false)}>
          <Text style={styles.botaoTexto}>Cancelar</Text>
        </Pressable>
        <Pressable style={[styles.botao, styles.botaoPrimario, (!mudou || enviando) && styles.desabilitado]} onPress={enviar} disabled={!mudou || enviando}>
          {enviando ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={[styles.botaoTexto, { color: cores.textoInverso }]}>Corrigir</Text>}
        </Pressable>
      </View>
    </View>
  );
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={styles.secao}>
      <Text style={styles.secaoTitulo}>{titulo}</Text>
      {children}
    </View>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={styles.linha}>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <Text style={styles.texto}>{valor}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center:          { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  container:       { padding: 24, gap: 12 },

  cabecalho:       { gap: 4 },
  titulo:          { fontSize: 18, fontWeight: '600', color: cores.textoForte },
  valor:           { fontSize: 24, fontWeight: '700' },
  subtitulo:       { fontSize: 13, color: cores.textoMedio },
  marcas:          { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  marca:           { fontSize: 12, color: cores.textoMedio, backgroundColor: cores.fundoSuave, borderRadius: raio.md, paddingHorizontal: 8, paddingVertical: 2 },

  acoes:           { flexDirection: 'row', gap: 12 },
  botao:           { flex: 1, borderRadius: raio.md, padding: 12, alignItems: 'center' },
  botaoPrimario:   { backgroundColor: cores.primaria },
  botaoSecundario: { borderWidth: 1, borderColor: cores.borda },
  botaoTexto:      { fontWeight: '600', fontSize: 15, color: cores.textoForte },
  desabilitado:    { opacity: 0.5 },
  motivo:          { fontSize: 13, color: cores.textoSuave },
  link:            { fontSize: 14, color: cores.primaria, fontWeight: '600' },
  linkTexto:       { color: cores.primaria },
  bloco:           { gap: 6 },
  formCorrigir:    { gap: 8, borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12 },
  input:           { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 10, fontSize: 15 },

  secao:           { gap: 6, marginTop: 16 },
  secaoTitulo:     { fontSize: 14, fontWeight: '600', color: cores.textoMedio, textTransform: 'uppercase', letterSpacing: 0.5 },
  linha:           { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: cores.bordaSuave },
  rotulo:          { fontSize: 13, color: cores.textoSuave },
  texto:           { fontSize: 13, color: cores.textoForte, flexShrink: 1, textAlign: 'right' },
  parcelas:        { gap: 6, marginTop: 4 },
  parcela:         { backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 10 },
  parcelaTexto:    { fontSize: 13, color: cores.textoForte },
  parcelaFatura:   { fontSize: 12, color: cores.textoSuave, marginTop: 2 },

  erro:            { color: cores.negativo, textAlign: 'center', padding: 16 },
  retry:           { padding: 10 },
  retryTexto:      { color: cores.primaria },
});
