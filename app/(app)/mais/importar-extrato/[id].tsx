import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ConferenciaDeSaldo } from '@/src/components/domain/ConferenciaDeSaldo';
import { PainelMovimento, type NomesDoCatalogo } from '@/src/components/domain/PainelMovimento';
import { ParesDeTransferencia } from '@/src/components/domain/ParesDeTransferencia';
import { useBreakpoint } from '@/src/hooks/useBreakpoint';
import { getCategorias } from '@/src/services/api/categorias';
import { getDashboard } from '@/src/services/api/dashboard';
import { getFormasPagamento } from '@/src/services/api/formasPagamento';
import { decidirMovimento, desfazerDecisaoMovimento, getConferenciaDaImportacao, getRevisaoImportacao, ligarDespesaALinha, soltarDespesaDaLinha, soltarLinhaDaTransferencia } from '@/src/services/api/importacoesExtrato';
import { getOrigensReceita } from '@/src/services/api/origensReceita';
import { nomeCasa } from '@/src/utils/casas';
import { competenciaAtual } from '@/src/utils/competencia';
import { notificar } from '@/src/utils/confirmar';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { dataReal, ehSaida, proximoPendente, resumoCurtoDaDecisao, textoSugestao, tituloDoMovimento } from '@/src/utils/importacaoExtrato';
import type { ParParaConfirmar } from '@/src/utils/transferencia';
import { normalizarDecisao } from '@/src/utils/vinculosDaLinha';
import { cores, raio } from '@/src/theme/tokens';
import type { ConferenciaDaImportacao, DecisaoMovimentoInput, FiltroRevisao, FormaPagamento, MovimentoRevisao, RevisaoImportacao } from '@/src/types';

// Revisão de uma importação (P4a, plano seção 8): lista no padrão das
// telas de Despesas, filtros e um painel por movimento. Sair no meio não
// perde nada — cada decisão é gravada na hora.

const FILTROS: { valor: FiltroRevisao; rotulo: string }[] = [
  { valor: 'pendentes', rotulo: 'Para revisar' },
  { valor: 'resolvidos', rotulo: 'Resolvidos' },
  { valor: 'todos', rotulo: 'Todos' },
];

export default function RevisaoImportacaoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const importacaoId = Number(id);
  const { painelDuplo } = useBreakpoint();

  const [dados, setDados] = useState<RevisaoImportacao | null>(null);
  const [filtro, setFiltro] = useState<FiltroRevisao>('pendentes');
  const [selecionadoId, setSelecionadoId] = useState<number | null>(null);
  const [irParaProxima, setIrParaProxima] = useState(true);
  const [terminou, setTerminou] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [saldo, setSaldo] = useState<ConferenciaDaImportacao | null>(null);
  const [formas, setFormas] = useState<FormaPagamento[]>([]);
  const [catalogo, setCatalogo] = useState<{ categorias: Map<number, string>; casas: Map<number, string>; origens: Map<number, string> }>({
    categorias: new Map(),
    casas: new Map(),
    origens: new Map(),
  });

  // Sempre a lista inteira: o filtro é na tela, e "ir para o próximo"
  // precisa enxergar as pendentes fora do filtro atual.
  const carregar = useCallback(async () => {
    // cada decisão muda a conferência; se ela falhar, a revisão segue sem o quadro
    getConferenciaDaImportacao(importacaoId).then(setSaldo).catch(() => setSaldo(null));
    try {
      const r = await getRevisaoImportacao(importacaoId, 'todos');
      // entrada com estorno segue 1:1; a lista de despesas é só da saída
      const revisao = { ...r, movimentos: r.movimentos.map(normalizarDecisao) };
      setDados(revisao);
      setErro(null);
      return revisao;
    } catch (e: unknown) {
      setErro((e as Error).message);
      return null;
    }
  }, [importacaoId]);

  useFocusEffect(
    useCallback(() => {
      carregar();
      getFormasPagamento(true).then(setFormas).catch(() => {});
      Promise.all([getCategorias(), getOrigensReceita(), getDashboard(competenciaAtual())])
        .then(([categorias, origens, dashboard]) =>
          setCatalogo({
            categorias: new Map(categorias.map((c) => [c.id, c.nome])),
            origens: new Map(origens.map((o) => [o.id, o.nome])),
            casas: new Map(dashboard.casas.map((c) => [c.id, nomeCasa(c)])),
          })
        )
        .catch(() => {});
    }, [carregar])
  );

  const nomes: NomesDoCatalogo = useMemo(
    () => ({
      categoria: (i) => catalogo.categorias.get(i),
      casa: (i) => catalogo.casas.get(i),
      origem: (i) => catalogo.origens.get(i),
      conta: (i) => dados?.contas_para_transferencia?.find((c) => c.id === i)?.nome,
      repasseDe: (i) => dados?.contas_para_transferencia?.find((c) => c.id === i && c.repasse)?.titular_nome,
    }),
    [catalogo, dados]
  );

  const movimentos = dados?.movimentos ?? [];
  const visiveis = movimentos.filter((m) =>
    filtro === 'todos' ? true : filtro === 'pendentes' ? m.status === 'pendente' : m.status === 'resolvido'
  );
  const selecionado = movimentos.find((m) => m.id === selecionadoId) ?? null;

  async function decidir(m: MovimentoRevisao, decisao: DecisaoMovimentoInput) {
    try {
      const { avisos } = await decidirMovimento(m.id, decisao);
      if (avisos.length > 0) notificar('Salvo', avisos.join('\n'));
    } catch (e: unknown) {
      notificar('Não deu para salvar', (e as Error).message);
      return;
    }
    const proximo = proximoPendente(movimentos, m.id);
    await carregar();
    if (proximo == null) {
      setSelecionadoId(null);
      setTerminou(true);
    } else {
      setSelecionadoId(irParaProxima ? proximo : null);
    }
  }

  async function desfazer(m: MovimentoRevisao) {
    try {
      await desfazerDecisaoMovimento(m.id);
      setTerminou(false);
      await carregar();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    }
  }

  // P6: mais uma despesa na mesma linha; a pessoa fica nela para ver o que ainda falta
  async function ligarOutra(m: MovimentoRevisao, entrada: { compra_id: number; parcela?: number | null }) {
    try {
      const { avisos } = await ligarDespesaALinha(m.id, entrada);
      if (avisos && avisos.length > 0) notificar('Salvo', avisos.join('\n'));
      await carregar();
    } catch (e: unknown) {
      notificar('Não deu para ligar', (e as Error).message);
      throw e;
    }
  }

  // sugestão por soma: liga as despesas uma a uma (a primeira resolve a linha); uma falha não desfaz as já ligadas
  async function ligarVarias(m: MovimentoRevisao, entradas: { compra_id: number; parcela?: number | null }[]) {
    try {
      for (const e of entradas) await ligarDespesaALinha(m.id, e);
    } catch (e: unknown) {
      notificar('Não deu para ligar tudo', (e as Error).message);
    }
    await carregar();
  }

  async function soltarDespesa(m: MovimentoRevisao, compraId: number, parcela: number | null) {
    try {
      await soltarDespesaDaLinha(m.id, compraId, parcela);
      setTerminou(false);
      await carregar();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    }
  }

  async function soltar(m: MovimentoRevisao) {
    try {
      await soltarLinhaDaTransferencia(m.id);
      setTerminou(false);
      await carregar();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    }
  }

  // um por vez: o que falhar não impede os outros, e a tela diz quais
  async function confirmarPares(pares: ParParaConfirmar[]) {
    const falhas: string[] = [];
    for (const { movimento, par } of pares) {
      try {
        await decidirMovimento(movimento.id, { transferencia_par: { movimento_id: par.movimento_id } });
      } catch (e: unknown) {
        falhas.push(`${formatCurrency(movimento.valor)} em ${formatDate(dataReal(movimento))}: ${(e as Error).message}`);
      }
    }
    setSelecionadoId(null);
    await carregar();
    if (falhas.length > 0) notificar('Nem todos foram confirmados', falhas.join('\n'));
  }

  if (erro && !dados) {
    return (
      <View style={styles.center}>
        <Text style={styles.erro}>{erro}</Text>
        <Pressable onPress={carregar}>
          <Text style={styles.link}>Tentar novamente</Text>
        </Pressable>
      </View>
    );
  }
  if (!dados) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const { importacao, contagem, conferencia } = dados;

  const painel = selecionado && (
    <PainelMovimento
      key={selecionado.id}
      movimento={selecionado}
      contaId={importacao.cartao_conta_id}
      nomes={nomes}
      formas={formas}
      contaTipo={importacao.conta_tipo ?? null}
      casasParaAcerto={dados.casas_para_acerto ?? []}
      contasParaTransferencia={dados.contas_para_transferencia}
      pessoasParaRepasse={dados.pessoas_para_repasse}
      onCadastrarConta={() => {
        // fecha o painel: no celular ele é um modal por cima da tela nova
        setSelecionadoId(null);
        router.push({ pathname: '/(app)/mais/cartoes-contas/novo', params: { tipo: 'debito', titularId: String(importacao.titular_id ?? '') } });
      }}
      onDecidir={(d) => decidir(selecionado, d)}
      onDesfazer={() => desfazer(selecionado)}
      onLigar={(e) => ligarOutra(selecionado, e)}
      onLigarVarias={(e) => ligarVarias(selecionado, e)}
      onAtualizar={carregar}
      onSoltarDespesa={(compraId, parcela) => soltarDespesa(selecionado, compraId, parcela)}
      onSoltar={() => soltar(selecionado)}
      irParaProxima={irParaProxima}
      onAlternarProxima={setIrParaProxima}
    />
  );

  const lista = (
    <FlatList
      data={visiveis}
      keyExtractor={(m) => String(m.id)}
      contentContainerStyle={styles.lista}
      ListHeaderComponent={
        <View style={styles.cabecalho}>
          <Text style={styles.titulo}>{importacao.conta_nome}</Text>
          {importacao.periodo_inicio && importacao.periodo_fim && (
            <Text style={styles.subtitulo}>
              {formatDate(importacao.periodo_inicio)} a {formatDate(importacao.periodo_fim)}
            </Text>
          )}
          <Text style={styles.subtitulo}>
            {contagem.pendentes > 0
              ? `${contagem.pendentes} de ${contagem.todos} para revisar`
              : `Todos os ${contagem.todos} movimentos resolvidos`}
          </Text>
          <Text style={styles.ajuda}>Só os movimentos deste arquivo. Importar parte de um mês não fecha o mês.</Text>

          {conferencia && conferencia.total_banco != null && (
            <View style={[styles.conferencia, Math.abs(conferencia.diferenca ?? 0) < 0.01 ? styles.conferenciaOk : styles.conferenciaDiferente]}>
              <Text style={styles.conferenciaTitulo}>
                Fatura com vencimento em {formatDate(conferencia.vencimento)}
              </Text>
              <Text style={styles.conferenciaTexto}>
                Banco: {formatCurrency(conferencia.total_banco)} · Tenência: {formatCurrency(conferencia.total_tenencia)}
                {Math.abs(conferencia.diferenca ?? 0) < 0.01 ? ' · bate!' : ` · diferença de ${formatCurrency(conferencia.diferenca ?? 0)}`}
              </Text>
              {Math.abs(conferencia.diferenca ?? 0) >= 0.01 && (
                <Text style={styles.ajuda}>
                  {conferencia.fatura_id == null
                    ? 'O Tenência ainda não tem compras nesta fatura.'
                    : 'Pode ser compra ainda não lançada, lançada em outro cartão, ou um crédito que o banco abate do total.'}
                </Text>
              )}
            </View>
          )}

          {saldo?.conferencia && <ConferenciaDeSaldo conferencia={saldo.conferencia} onMudou={carregar} />}
          {saldo?.motivo === 'arquivo_sem_saldo' && (
            <Pressable
              onPress={() => router.push({ pathname: '/(app)/mais/cartoes-contas/conferir', params: { cartaoId: saldo.cartao_conta_id, nome: importacao.conta_nome } })}
            >
              <Text style={styles.link}>Este arquivo não trouxe saldo. Conferir digitando o saldo</Text>
            </Pressable>
          )}

          <ParesDeTransferencia
            movimentos={movimentos}
            onConfirmar={confirmarPares}
            onAbrir={(movimentoId) => {
              setTerminou(false);
              setSelecionadoId(movimentoId);
            }}
          />

          {terminou && contagem.pendentes === 0 && (
            <View style={styles.fim}>
              <Text style={styles.fimTitulo}>Tudo que precisava de revisão foi resolvido!</Text>
              <Text style={styles.fimTexto}>Você organizou todos os movimentos que estavam pendentes nesta importação.</Text>
            </View>
          )}

          <View style={styles.filtros}>
            {FILTROS.map((f) => (
              <Pressable key={f.valor} style={[styles.filtro, filtro === f.valor && styles.filtroAtivo]} onPress={() => setFiltro(f.valor)}>
                <Text style={[styles.filtroTexto, filtro === f.valor && styles.filtroTextoAtivo]}>
                  {f.rotulo} ({contagem[f.valor]})
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      }
      ListEmptyComponent={
        <Text style={styles.ajuda}>
          {filtro === 'pendentes' ? 'Nada para revisar aqui.' : filtro === 'resolvidos' ? 'Nenhum movimento resolvido ainda.' : 'Sem movimentos.'}
        </Text>
      }
      renderItem={({ item: m }) => (
        <Pressable
          style={[styles.linha, m.id === selecionadoId && styles.linhaSelecionada]}
          onPress={() => {
            setTerminou(false);
            setSelecionadoId(m.id);
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.linhaTitulo} numberOfLines={1}>{tituloDoMovimento(m)}</Text>
            <Text style={styles.linhaDetalhe} numberOfLines={1}>
              {formatDate(dataReal(m))}
              {m.acao ? ` · ${m.acao}` : ''}
            </Text>
            {m.status === 'pendente' && m.sugestoes[0] && (
              <Text style={styles.linhaSugestao} numberOfLines={1}>
                Sugestão: {textoSugestao(m.sugestoes[0], nomes, !ehSaida(m), m.pares_de_transferencia)}
              </Text>
            )}
            {m.status === 'resolvido' && <Text style={styles.linhaResolvida} numberOfLines={1}>✓ {m.decisao && resumoCurtoDaDecisao(m.decisao)}</Text>}
          </View>
          <Text style={[styles.linhaValor, ehSaida(m) ? styles.saida : styles.entrada]}>{formatCurrency(m.valor)}</Text>
        </Pressable>
      )}
    />
  );

  if (painelDuplo) {
    return (
      <View style={styles.corpo}>
        <View style={{ flex: 1 }}>{lista}</View>
        {painel && (
          <View style={styles.painel}>
            <View style={styles.painelCabecalho}>
              <Text style={styles.painelTitulo}>{selecionado?.status === 'resolvido' ? 'Movimento resolvido' : 'Revisar movimento'}</Text>
              <Pressable onPress={() => setSelecionadoId(null)} style={styles.painelFechar}>
                <Text style={styles.painelFecharTexto}>✕</Text>
              </Pressable>
            </View>
            {painel}
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {lista}
      <Modal visible={selecionado != null} animationType="slide" onRequestClose={() => setSelecionadoId(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }}>
          <View style={styles.painelCabecalho}>
            <Text style={styles.painelTitulo}>{selecionado?.status === 'resolvido' ? 'Movimento resolvido' : 'Revisar movimento'}</Text>
            <Pressable onPress={() => setSelecionadoId(null)} style={styles.painelFechar}>
              <Text style={styles.painelFecharTexto}>Fechar</Text>
            </Pressable>
          </View>
          {painel}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center:            { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  erro:              { color: cores.negativo, textAlign: 'center', padding: 16 },
  link:              { color: cores.primaria },
  corpo:             { flex: 1, flexDirection: 'row' },
  lista:             { padding: 16, gap: 6, flexGrow: 1 },
  cabecalho:         { gap: 4, marginBottom: 8 },
  titulo:            { fontSize: 20, fontWeight: 'bold' },
  subtitulo:         { fontSize: 14, color: cores.textoMedio },
  ajuda:             { fontSize: 12, color: cores.textoSuave },
  fim:               { backgroundColor: cores.positivoSuave, borderRadius: raio.md, padding: 14, gap: 4, marginTop: 8 },
  fimTitulo:         { fontSize: 15, fontWeight: '600', color: cores.positivo },
  fimTexto:          { fontSize: 14, color: cores.textoForte },
  conferencia:       { borderRadius: raio.md, padding: 12, gap: 2, marginTop: 8 },
  conferenciaOk:     { backgroundColor: cores.positivoSuave },
  conferenciaDiferente: { backgroundColor: cores.alertaSuave },
  conferenciaTitulo: { fontSize: 13, fontWeight: '600', color: cores.textoForte },
  conferenciaTexto:  { fontSize: 14, color: cores.textoForte },
  filtros:           { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  filtro:            { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 12 },
  filtroAtivo:       { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  filtroTexto:       { fontSize: 13, color: cores.textoMedio },
  filtroTextoAtivo:  { color: cores.primaria, fontWeight: '600' },
  linha:             { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: raio.md, borderBottomWidth: 1, borderBottomColor: cores.bordaSuave },
  linhaSelecionada:  { backgroundColor: cores.primariaSuave },
  linhaTitulo:       { fontSize: 15, fontWeight: '500' },
  linhaDetalhe:      { fontSize: 12, color: cores.textoSuave, marginTop: 2 },
  linhaSugestao:     { fontSize: 12, color: cores.primaria, marginTop: 2 },
  linhaResolvida:    { fontSize: 12, color: cores.positivo, marginTop: 2 },
  linhaValor:        { fontSize: 15, fontWeight: '600' },
  saida:             { color: cores.negativo },
  entrada:           { color: cores.positivo },
  painel:            { width: 460, borderLeftWidth: 1, borderLeftColor: cores.bordaSuave, backgroundColor: cores.fundo },
  painelCabecalho:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 4 },
  painelTitulo:      { fontSize: 15, fontWeight: '600' },
  painelFechar:      { padding: 6 },
  painelFecharTexto: { fontSize: 15, color: cores.textoSuave },
});
