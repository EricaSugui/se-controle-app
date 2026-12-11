import { CompraEditor } from '@/src/components/domain/CompraEditor';
import { MonthPicker } from '@/src/components/ui/MonthPicker';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { IconeRecorrencia, MarcaRecorrencia } from '@/src/components/ui/MarcaRecorrencia';
import { CabecalhoDia, DetalhesLancamento, LinhaLancamento } from '@/src/components/ui/LancamentoCompacto';
import { agruparPorDia } from '@/src/utils/agruparPorDia';
import { useBreakpoint } from '@/src/hooks/useBreakpoint';
import { useHover } from '@/src/hooks/useHover';
import { deleteCompra, deleteCompraEmGrupo, getCompras, getComprasCaixa } from '@/src/services/api/compras';
import { SeletorEixo, type Eixo } from '@/src/components/ui/SeletorEixo';
import { acaoDaLinha, deCompra, deParcela, marcaDoGrupo, rotuloMoeda, rotuloParcelas, type LinhaDespesa } from '@/src/utils/linhaDespesa';
import { mensagemDeExclusao } from '@/src/utils/acaoDaDespesa';
import { DespesaLeitura } from '@/src/components/domain/DespesaLeitura';
import { textoValorDuplo } from '@/src/utils/moeda';
import { marcaDeEstorno } from '@/src/utils/estorno';
import { cores, raio } from '@/src/theme/tokens';
import { competenciaAtual, intervaloDaCompetencia } from '@/src/utils/competencia';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { SeletorMoedaEmFoco } from '@/src/components/ui/SeletorMoedaEmFoco';
import { useMoedaEmFoco, useMoedas } from '@/src/context/MoedasContext';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useDadosDaTela } from '@/src/hooks/useDadosDaTela';
import { ActivityIndicator, FlatList, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';

type CampoOrdenacao = 'data' | 'descricao' | 'categoria' | 'pessoa' | 'cartao' | 'valor';
type DirecaoOrdenacao = 'asc' | 'desc';

export default function GastosScreen() {
  // Competência e gasto aberto vivem na URL, não em useState: assim o mês
  // é compartilhável por link, o voltar do browser funciona, e trocar de
  // linha no painel lateral não remonta a lista.
  const params = useLocalSearchParams<{ competencia?: string; editar?: string; ver?: string; corrigir?: string; eixo?: string }>();
  const competencia = params.competencia || competenciaAtual();
  // Competência (padrão): uma linha por compra, no mês a que pertence.
  // Caixa: uma linha por parcela que sai do caixa no mês, pela data da compra.
  const eixo: Eixo = params.eixo === 'caixa' ? 'caixa' : 'competencia';
  // Painel ao lado (desktop largo): a leitura (ver) ou o formulário (editar).
  const editandoId = params.editar ? Number(params.editar) : null;
  const vendoId = editandoId == null && params.ver ? Number(params.ver) : null;
  const abertoId = editandoId ?? vendoId;

  const [seletorVisivel, setSeletorVisivel] = useState(false);
  const buscar = useCallback(() => {
    const { de, ate } = intervaloDaCompetencia(competencia);
    return eixo === 'caixa'
      ? getComprasCaixa(de, ate).then((l) => l.map(deParcela))
      : getCompras(competencia).then((l) => l.map(deCompra));
  }, [competencia, eixo]);

  const { dados, carregando: loading, erro: error, recarregar: carregar } = useDadosDaTela<LinhaDespesa[]>(buscar);
  const todosItens = useMemo(() => dados ?? [], [dados]);
  // nenhuma soma mistura moedas: a lista mostra as casas da moeda em foco
  const { noFoco, moedaEmFoco } = useMoedaEmFoco();
  const itens = useMemo(() => noFoco(todosItens, (l) => l.casaId), [todosItens, noFoco]);
  // Os 4 campos de cada card já são colunas querendo existir; acima de
  // 768px eles viram tabela de verdade.
  const [ordenacao, setOrdenacao] = useState<{ campo: CampoOrdenacao; direcao: DirecaoOrdenacao }>({
    campo: 'data',
    direcao: 'desc',
  });
  const { compacto, painelDuplo } = useBreakpoint();
  const mostrandoPainel = painelDuplo && abertoId != null;

  const itensOrdenados = useMemo(() => ordenarCompras(itens, ordenacao), [itens, ordenacao]);
  // Celular: grupos por dia (a ordenação por coluna é só da tabela).
  const grupos = useMemo(
    () => agruparPorDia(itens, (l) => l.data, (l) => l.valor, { relativo: competencia === competenciaAtual() }),
    [itens, competencia]
  );
  // Despesa aberta na janela de detalhes (celular).
  const [detalhe, setDetalhe] = useState<LinhaDespesa | null>(null);
  const acaoDoDetalhe = detalhe ? acaoDaLinha(detalhe) : null;

  const vazio = (
    <EmptyState
      titulo={eixo === 'caixa' ? 'Nada sai do caixa neste mês' : 'Nenhuma despesa neste mês'}
      // Sem botão aqui: "+ Nova despesa" já fica sempre visível (rodapé no
      // celular, topo no desktop).
      descricao={eixo === 'caixa'
        ? 'Nenhuma parcela vence e nenhum pagamento sai da conta neste mês.'
        : 'Use “+ Nova despesa” para registrar a primeira.'}
    />
  );

  function alternarOrdenacao(campo: CampoOrdenacao) {
    setOrdenacao((atual) => {
      if (atual.campo === campo) {
        return { campo, direcao: atual.direcao === 'asc' ? 'desc' : 'asc' };
      }

      return {
        campo,
        direcao: campo === 'data' || campo === 'valor' ? 'desc' : 'asc',
      };
    });
  }

  function irPara(competenciaNova: string) {
    router.setParams({ competencia: competenciaNova });
  }

  function fecharPainel() {
    router.setParams({ editar: undefined, ver: undefined, corrigir: undefined });
  }

  // Só o desktop largo abre no painel. Abaixo disso vai para a tela cheia,
  // que no celular é o único jeito de o gesto de voltar fechar a tela
  // (setParams não empilha no navegador nativo).
  // Ver, editar e excluir agem sobre a COMPRA (no caixa, a linha é uma parcela dela).
  function ver(compraId: number, corrigir = false) {
    if (painelDuplo) {
      router.setParams({ ver: String(compraId), editar: undefined, corrigir: corrigir ? '1' : undefined });
      return;
    }
    router.push({ pathname: '/(app)/despesas/[id]', params: corrigir ? { id: compraId, corrigir: '1' } : { id: compraId } });
  }

  function editar(compraId: number) {
    if (painelDuplo) {
      router.setParams({ editar: String(compraId), ver: undefined, corrigir: undefined });
      return;
    }
    router.push({ pathname: '/(app)/despesas/[id]/editar', params: { id: compraId } });
  }

  // Editar ou "Corrigir valor", conforme a despesa já entrou num acerto.
  function editarOuCorrigir(item: LinhaDespesa) {
    if (acaoDaLinha(item).tipo === 'corrigir') ver(item.compraId, true);
    else editar(item.compraId);
  }

  function confirmarExcluir(item: LinhaDespesa) {
    const emPartes = item.grupoId != null && item.grupoPartes >= 2;
    confirmar(
      {
        titulo: 'Excluir despesa',
        mensagem: mensagemDeExclusao({ descricao: item.descricao, emAcerto: item.emAcerto, acertoEm: item.acertoEm, grupoPartes: emPartes ? item.grupoPartes : 0 }),
        textoConfirmar: 'Excluir',
      },
      () => excluir(item.compraId, emPartes ? item.grupoId : null)
    );
  }

  async function excluir(id: number, grupoId: string | null = null) {
    try {
      if (grupoId) await deleteCompraEmGrupo(grupoId);
      else await deleteCompra(id);
      // Excluir o que está aberto no painel deixaria a tela órfã.
      if (abertoId === id) fecharPainel();
      carregar();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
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

  return (
    <View style={styles.container}>
      {/* No desktop a competência e o botão de nova compra dividem a linha;
          no celular o botão continua fixo no rodapé, ao alcance do polegar. */}
      <View style={[styles.cabecalho, !compacto && styles.cabecalhoLargo]}>
        <Pressable onPress={() => setSeletorVisivel(true)} style={styles.competenciaBotao}>
          <Text style={styles.competencia}>{competencia}</Text>
          <Text style={styles.competenciaHint}>▼ trocar mês</Text>
        </Pressable>

        <SeletorEixo
          eixo={eixo}
          onChange={(e) => router.setParams({ eixo: e === 'caixa' ? 'caixa' : undefined, editar: undefined, ver: undefined })}
          dica={eixo === 'caixa'
            ? `Caixa: o que sai da conta em ${competencia}, pela data da compra`
            : 'Competência: despesas decididas neste mês'}
        />

        {!compacto && <BotaoNova />}
      </View>
      <SeletorMoedaEmFoco />

      <View style={styles.corpo}>
        {compacto ? (
          // Celular: agrupado por dia, linha compacta; toque abre os detalhes.
          <SectionList
            sections={grupos}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.lista}
            stickySectionHeadersEnabled={false}
            ListEmptyComponent={vazio}
            renderSectionHeader={({ section }) => (
              <CabecalhoDia titulo={section.titulo} total={section.total} cor={cores.negativo} moeda={moedaEmFoco} />
            )}
            renderItem={({ item }) => (
              <LinhaLancamento
                moeda={moedaEmFoco}
                titulo={item.descricao || item.categoria_nome || 'Sem descrição'}
                subtitulo={[marcaDaLinha(item), item.categoria_nome, item.pessoa_nome, rotuloMoeda(item)].filter(Boolean).join(' · ')}
                valor={item.valor}
                cor={corDoValor(item.valor)}
                recorrente={item.despesa_fixa_id != null}
                complemento={rotuloParcelas(item)}
                onPress={() => setDetalhe(item)}
              />
            )}
          />
        ) : (
          <FlatList
            data={itensOrdenados}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.tabela}
            ListHeaderComponent={
              itensOrdenados.length === 0 ? null : (
                <CabecalhoTabela ordenacao={ordenacao} onOrdenar={alternarOrdenacao} />
              )
            }
            ListEmptyComponent={vazio}
            renderItem={({ item }: { item: LinhaDespesa }) => (
              <LinhaTabela
                item={item}
                selecionado={item.compraId === abertoId}
                onVer={() => ver(item.compraId)}
                onEditar={() => editarOuCorrigir(item)}
                onExcluir={() => confirmarExcluir(item)}
              />
            )}
          />
        )}

        {mostrandoPainel && (
          <View style={styles.painel}>
            <View style={styles.painelCabecalho}>
              <Text style={styles.painelTitulo}>{editandoId != null ? 'Editar despesa' : 'Despesa'}</Text>
              <Pressable onPress={fecharPainel} style={styles.painelFechar}>
                <Text style={styles.painelFecharTexto}>✕</Text>
              </Pressable>
            </View>
            {/* key: trocar de linha remonta, senão a tela ficaria com o
                estado da compra anterior enquanto carrega. */}
            {editandoId != null ? (
              <CompraEditor
                key={`editar-${editandoId}`}
                id={editandoId}
                onSalvo={() => {
                  fecharPainel();
                  carregar();
                }}
              />
            ) : (
              <DespesaLeitura
                key={`ver-${vendoId}-${params.corrigir ?? ''}`}
                id={vendoId!}
                corrigir={params.corrigir === '1'}
                onEditar={editar}
                onFim={() => {
                  fecharPainel();
                  carregar();
                }}
              />
            )}
          </View>
        )}
      </View>

      {compacto && (
        <View style={styles.rodape}>
          <BotaoNova />
        </View>
      )}

      <MonthPicker
        visivel={seletorVisivel}
        valor={competencia}
        onSelecionar={irPara}
        onFechar={() => setSeletorVisivel(false)}
      />

      {detalhe && (
        <DetalhesLancamento
          moeda={moedaEmFoco}
          visivel
          titulo={detalhe.descricao || detalhe.categoria_nome || 'Despesa'}
          valor={detalhe.valor}
          cor={corDoValor(detalhe.valor)}
          marca={detalhe.despesa_fixa_id != null ? (
            <MarcaRecorrencia tipo="despesa" referencia={detalhe.competencia_referencia} competencia={detalhe.competencia} />
          ) : undefined}
          linhas={[
            { rotulo: detalhe.dataCaixa ? 'Data da compra' : 'Data', valor: formatDate(detalhe.data) },
            ...(detalhe.dataCaixa ? [{ rotulo: 'Sai do caixa em', valor: formatDate(detalhe.dataCaixa) }] : []),
            { rotulo: 'Categoria', valor: detalhe.categoria_nome || '—' },
            { rotulo: 'Quem gastou', valor: detalhe.pessoa_nome || '—' },
            { rotulo: 'Cartão/conta', valor: detalhe.cartao_conta_nome || '—' },
            ...(detalhe.totalParcelas > 1
              ? [{
                  rotulo: 'Parcelas',
                  valor: detalhe.numeroParcela != null
                    ? `${detalhe.numeroParcela}/${detalhe.totalParcelas} · total ${formatCurrency(detalhe.valorParcela * detalhe.totalParcelas, moedaEmFoco)}`
                    : `${detalhe.totalParcelas}x de ${formatCurrency(detalhe.valorParcela, moedaEmFoco)}`,
                }]
              : []),
            ...(detalhe.moedaOriginal && detalhe.valorOriginal != null
              ? [{
                  rotulo: detalhe.conversao === 'estimada' ? 'Em outra moeda (estimado)' : 'Em outra moeda',
                  valor: textoValorDuplo(detalhe.valor, detalhe.moedaOriginal, detalhe.valorOriginal, moedaEmFoco),
                }]
              : []),
            ...(marcaDoGrupo(detalhe) ? [{ rotulo: 'Pago por mais de um meio', valor: `${marcaDoGrupo(detalhe)} da mesma compra` }] : []),
            { rotulo: 'Competência', valor: detalhe.competencia },
            ...(detalhe.estornado > 0 ? [{ rotulo: 'Já voltou', valor: formatCurrency(detalhe.estornado, moedaEmFoco) }] : []),
            ...(detalhe.emAcerto
              ? [{ rotulo: 'Acerto', valor: detalhe.acertoEm ? `Entrou no acerto de ${formatDate(detalhe.acertoEm)}` : 'Já entrou num acerto' }]
              : []),
          ]}
          podeEditar={acaoDoDetalhe!.tipo !== 'nenhuma'}
          rotuloEditar={acaoDoDetalhe!.tipo === 'corrigir' ? 'Corrigir valor' : 'Editar'}
          podeExcluir={detalhe.pode_editar}
          motivo={acaoDoDetalhe!.tipo === 'nenhuma' ? acaoDoDetalhe!.motivo : undefined}
          onVerDetalhes={() => { const item = detalhe; setDetalhe(null); ver(item.compraId); }}
          onEditar={() => { const item = detalhe; setDetalhe(null); editarOuCorrigir(item); }}
          onExcluir={() => { const item = detalhe; setDetalhe(null); confirmarExcluir(item); }}
          onFechar={() => setDetalhe(null)}
        />
      )}
    </View>
  );
}

// valor negativo é dinheiro que voltou (estorno)
const corDoValor = (valor: number) => (valor < 0 ? cores.positivo : cores.negativo);

const marcaDaLinha = (l: LinhaDespesa) =>
  [marcaDeEstorno({ estornoDeId: l.estornoDeId, aIdentificar: l.aIdentificar, estornado: l.estornado, total: l.totalCompra, canceladas: l.canceladas }), marcaDoGrupo(l)]
    .filter(Boolean)
    .join(' · ') || undefined;

function BotaoNova() {
  const { hover, hoverProps } = useHover();

  return (
    <Pressable
      {...hoverProps}
      style={[styles.botaoNova, hover && styles.botaoNovaHover]}
      onPress={() => router.push('/(app)/despesas/novo')}
    >
      <Text style={styles.botaoNovaTexto}>+ Nova despesa</Text>
    </Pressable>
  );
}

function CabecalhoTabela({
  ordenacao,
  onOrdenar,
}: {
  ordenacao: { campo: CampoOrdenacao; direcao: DirecaoOrdenacao };
  onOrdenar: (campo: CampoOrdenacao) => void;
}) {
  return (
    <View style={styles.thead}>
      <CabecalhoOrdenavel
        label="Data"
        campo="data"
        estiloColuna={COL.data}
        ordenacao={ordenacao}
        onOrdenar={onOrdenar}
      />
      <CabecalhoOrdenavel
        label="Descrição"
        campo="descricao"
        estiloColuna={COL.descricao}
        ordenacao={ordenacao}
        onOrdenar={onOrdenar}
      />
      <CabecalhoOrdenavel
        label="Categoria"
        campo="categoria"
        estiloColuna={COL.categoria}
        ordenacao={ordenacao}
        onOrdenar={onOrdenar}
      />
      <CabecalhoOrdenavel
        label="Quem gastou"
        campo="pessoa"
        estiloColuna={COL.pessoa}
        ordenacao={ordenacao}
        onOrdenar={onOrdenar}
      />
      <CabecalhoOrdenavel
        label="Cartão/conta"
        campo="cartao"
        estiloColuna={COL.cartao}
        ordenacao={ordenacao}
        onOrdenar={onOrdenar}
      />
      <CabecalhoOrdenavel
        label="Valor"
        campo="valor"
        estiloColuna={[COL.valor, styles.thDireita]}
        ordenacao={ordenacao}
        onOrdenar={onOrdenar}
      />
      <View style={COL.acoes} />
    </View>
  );
}

function CabecalhoOrdenavel({
  label,
  campo,
  estiloColuna,
  ordenacao,
  onOrdenar,
}: {
  label: string;
  campo: CampoOrdenacao;
  estiloColuna: object;
  ordenacao: { campo: CampoOrdenacao; direcao: DirecaoOrdenacao };
  onOrdenar: (campo: CampoOrdenacao) => void;
}) {
  const selecionado = ordenacao.campo === campo;
  const seta = selecionado ? (ordenacao.direcao === 'asc' ? ' ▲' : ' ▼') : '';

  return (
    <Pressable onPress={() => onOrdenar(campo)} style={estiloColuna} accessibilityRole="button">
      <Text style={[styles.th, selecionado && styles.thAtivo]}>{`${label}${seta}`}</Text>
    </Pressable>
  );
}

function ordenarCompras(itens: LinhaDespesa[], ordenacao: { campo: CampoOrdenacao; direcao: DirecaoOrdenacao }) {
  const fator = ordenacao.direcao === 'asc' ? 1 : -1;

  return [...itens].sort((a, b) => {
    let comparacao = 0;

    switch (ordenacao.campo) {
      case 'data':
        comparacao = compararTexto(a.data, b.data);
        break;
      case 'descricao':
        comparacao = compararTexto(a.descricao || '', b.descricao || '');
        break;
      case 'categoria':
        comparacao = compararTexto(a.categoria_nome || '', b.categoria_nome || '');
        break;
      case 'pessoa':
        comparacao = compararTexto(a.pessoa_nome || '', b.pessoa_nome || '');
        break;
      case 'cartao':
        comparacao = compararTexto(a.cartao_conta_nome || '', b.cartao_conta_nome || '');
        break;
      case 'valor':
        comparacao = compararNumero(a.valor, b.valor);
        break;
    }

    if (comparacao === 0) {
      comparacao = a.id - b.id;
    }

    return comparacao * fator;
  });
}

function compararTexto(a: string, b: string) {
  return a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });
}

function compararNumero(a: number, b: number) {
  return a - b;
}

// A linha inteira abre a leitura; o link Ver repete isso para quem não sabe
// que pode clicar. Plano: docs/planos/detalhe-da-despesa.md.
function LinhaTabela({
  item,
  selecionado,
  onVer,
  onEditar,
  onExcluir,
}: {
  item: LinhaDespesa;
  selecionado: boolean;
  onVer: () => void;
  onEditar: () => void;
  onExcluir: () => void;
}) {
  const { hover, hoverProps } = useHover();
  const moeda = useMoedas().moedaDaCasa(item.casaId);
  const acao = acaoDaLinha(item);

  return (
    <Pressable
      {...hoverProps}
      onPress={onVer}
      accessibilityRole="button"
      accessibilityLabel={`Ver ${item.descricao || 'despesa'}`}
      style={[styles.tr, hover && styles.trHover, selecionado && styles.trSelecionada]}
    >
      <Text style={[styles.td, COL.data]}>{formatDate(item.data)}</Text>
      <Text style={[styles.td, styles.tdForte, COL.descricao]} numberOfLines={1}>
        {item.despesa_fixa_id != null && <IconeRecorrencia />}
        {item.descricao || '—'}
      </Text>
      <Text style={[styles.td, COL.categoria]} numberOfLines={1}>
        {item.categoria_nome || '—'}
      </Text>
      <Text style={[styles.td, COL.pessoa]} numberOfLines={1}>
        {item.pessoa_nome || '—'}
      </Text>
      <Text style={[styles.td, COL.cartao]} numberOfLines={1}>
        {item.cartao_conta_nome || '—'}
      </Text>

      <View style={COL.valor}>
        <Text style={[styles.tdValor, { color: corDoValor(item.valor) }]}>{formatCurrency(item.valor, moeda)}</Text>
        {item.totalParcelas > 1 && (
          <Text style={styles.tdParcelas}>
            {item.numeroParcela != null
              ? `Parcela ${item.numeroParcela}/${item.totalParcelas}`
              : `${item.totalParcelas}x de ${formatCurrency(item.valorParcela, moeda)}`}
          </Text>
        )}
        {rotuloMoeda(item) && <Text style={styles.tdParcelas}>{rotuloMoeda(item)}</Text>}
        {marcaDaLinha(item) && <Text style={styles.tdParcelas}>{marcaDaLinha(item)}</Text>}
      </View>

      <View style={[COL.acoes, styles.acoes]}>
        <AcaoTexto label="Ver" cor={cores.primaria} onPress={onVer} />
        {acao.tipo !== 'nenhuma' && (
          <AcaoTexto label={acao.tipo === 'corrigir' ? 'Corrigir valor' : 'Editar'} cor={cores.primaria} onPress={onEditar} />
        )}
        {item.pode_editar && <AcaoTexto label="Excluir" cor={cores.negativo} onPress={onExcluir} />}
      </View>
    </Pressable>
  );
}

function AcaoTexto({ label, cor, onPress }: { label: string; cor: string; onPress: () => void }) {
  const { hover, hoverProps } = useHover();

  return (
    <Pressable {...hoverProps} onPress={onPress}>
      <Text style={[styles.acaoTexto, { color: cor }, hover && styles.acaoTextoHover]}>{label}</Text>
    </Pressable>
  );
}

// Larguras compartilhadas entre o cabeçalho e as linhas — se divergirem, as
// colunas desalinham.
const COL = StyleSheet.create({
  data:      { width: 92 },
  descricao: { flex: 2, minWidth: 110 },
  categoria: { flex: 1, minWidth: 80 },
  pessoa:    { flex: 1, minWidth: 80 },
  cartao:    { flex: 1, minWidth: 80 },
  valor:     { width: 150, alignItems: 'flex-end' },
  acoes:     { width: 196 },
});

const styles = StyleSheet.create({
  center:            { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  container:         { flex: 1 },

  cabecalho:         { paddingTop: 16, paddingHorizontal: 16, gap: 10 },
  cabecalhoLargo:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  competenciaBotao:  { alignItems: 'center' },
  competencia:       { fontSize: 18, fontWeight: 'bold' },
  competenciaHint:   { fontSize: 12, color: cores.textoSuave, marginTop: 2 },

  corpo:             { flex: 1, flexDirection: 'row' },
  lista:             { paddingHorizontal: 16, paddingBottom: 16, flexGrow: 1 },
  tabela:            { padding: 16, flexGrow: 1 },

  painel:            { width: 420, borderLeftWidth: 1, borderLeftColor: cores.bordaSuave, backgroundColor: cores.fundo },
  painelCabecalho:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 4 },
  painelTitulo:      { fontSize: 15, fontWeight: '600' },
  painelFechar:      { padding: 6 },
  painelFecharTexto: { fontSize: 16, color: cores.textoSuave },

  // Tabela (desktop)
  thead:             { flexDirection: 'row', gap: 12, paddingHorizontal: 12, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: cores.bordaSuave },
  th:                { fontSize: 12, fontWeight: '600', color: cores.textoSuave, textTransform: 'uppercase', letterSpacing: 0.4 },
  thAtivo:           { color: cores.primaria },
  thDireita:         { textAlign: 'right' },
  tr:                { flexDirection: 'row', gap: 12, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderRadius: raio.md, borderBottomWidth: 1, borderBottomColor: cores.bordaSuave },
  trHover:           { backgroundColor: cores.fundoHover },
  trSelecionada:     { backgroundColor: cores.primariaSuave },
  td:                { fontSize: 13, color: cores.textoMedio },
  tdForte:           { color: cores.textoForte, fontWeight: '500' },
  tdValor:           { fontSize: 14, fontWeight: '600', color: cores.negativo },
  tdParcelas:        { fontSize: 11, color: cores.textoSuave, marginTop: 2 },

  acoes:             { flexDirection: 'row', gap: 14 },
  acaoTexto:         { fontSize: 14 },
  acaoTextoHover:    { textDecorationLine: 'underline' },

  rodape:            { padding: 16 },
  botaoNova:         { backgroundColor: cores.primaria, borderRadius: raio.md, paddingVertical: 12, paddingHorizontal: 18, alignItems: 'center' },
  botaoNovaHover:    { opacity: 0.9 },
  botaoNovaTexto:    { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },

  erro:              { color: cores.negativo, textAlign: 'center', padding: 16 },
  retry:             { padding: 10 },
  retryTexto:        { color: cores.primaria },
});
