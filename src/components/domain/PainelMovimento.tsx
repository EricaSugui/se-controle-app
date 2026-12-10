import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { NovaDespesa } from '@/src/components/domain/NovaDespesa';
import { NovaReceita } from '@/src/components/domain/NovaReceita';
import { ComprasParaEstorno } from '@/src/components/domain/ComprasParaEstorno';
import { CreditoDeDivida, type EscolhaDeDivida } from '@/src/components/domain/CreditoDeDivida';
import { JuntarDaLinha } from '@/src/components/domain/JuntarDaLinha';
import { LigarOutraDespesa } from '@/src/components/domain/LigarOutraDespesa';
import { SugestaoPorSoma } from '@/src/components/domain/SugestaoPorSoma';
import { EstornoAIdentificar } from '@/src/components/domain/EstornoAIdentificar';
import { PagamentoDeAcerto } from '@/src/components/domain/PagamentoDeAcerto';
import { TransferenciaEntreContas } from '@/src/components/domain/TransferenciaEntreContas';
import { HistoricoDaTransferencia } from '@/src/components/domain/HistoricoDaTransferencia';
import { FaturaDoPagamento } from '@/src/components/domain/FaturaDoPagamento';
import { OutraPontaDoPagamento } from '@/src/components/domain/OutraPontaDoPagamento';
import { ligarFaturaPaga } from '@/src/services/api/importacoesExtrato';
import { cabeFaturaPaga, faturasDoPar, rotuloDaFatura, textoDaOutraPonta } from '@/src/utils/pagamentoDeFatura';
import { cabePagamentoDeAcerto } from '@/src/utils/pagamentoDeAcerto';
import { cabeTransferencia, decisaoDaEscolha, escolhaInicial, textoDaDiferenca, textoDaSituacao, textoDeDesfazer, type EscolhaInicial } from '@/src/utils/transferencia';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { ChaveDeEnvio, mensagemDeErroAoSalvar } from '@/src/utils/chaveDeEnvio';
import { corrigirValorDaDespesa, diferencaDeValor, podeCorrigirValor, textoDaCorrecao } from '@/src/utils/corrigirValorDaDespesa';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { situacaoDosVinculos, valorParaCriar } from '@/src/utils/vinculosDaLinha';
import { formatarEmMoeda } from '@/src/utils/moeda';
import {
  dataReal,
  ehSaida,
  perguntaDoMovimento,
  preValoresDespesa,
  preValoresReceita,
  ROTULO_MOTIVO,
  decisaoDeCompra,
  decisaoDoCandidato,
  rotuloDoCandidato,
  textoParcela,
  sugestaoParaFormulario,
  textoSugestao,
  tituloDoMovimento,
} from '@/src/utils/importacaoExtrato';
import { cores, raio } from '@/src/theme/tokens';
import type { CasaParaAcerto, ContaDeTransferencia, DecisaoMovimentoInput, DespesaParaVincular, FormaPagamento, MotivoSemLancamento, MovimentoRevisao, PessoaParaRepasse, SugestaoMovimento } from '@/src/types';

// Painel de revisão de uma linha do extrato (P4a, plano seção 8): a
// evidência do banco no topo, a pergunta e as quatro decisões. Sugestões
// só sugerem — a pessoa confirma.

type Modo = 'escolher' | 'criar' | 'ligar_outra' | 'criar_outra' | 'vinculo' | 'estorno' | 'acerto' | 'transferencia' | 'sem_lancamento' | 'divida' | 'fatura_paga' | 'par_fatura';

// compra e receita têm numeração própria: o candidato se identifica pelos dois
const chaveDoCandidato = (c: { tipo: string; id: number }) => `${c.tipo}-${c.id}`;

export type NomesDoCatalogo = {
  categoria: (id: number) => string | undefined;
  casa: (id: number) => string | undefined;
  origem: (id: number) => string | undefined;
  conta: (id: number) => string | undefined;
  repasseDe: (id: number) => string | undefined;
};

type Props = {
  movimento: MovimentoRevisao;
  contaId: number;
  nomes: NomesDoCatalogo;
  /** Catálogo de formas de pagamento, para pré-preencher PIX, Boleto ou Débito. */
  formas: FormaPagamento[];
  /** Tipo da conta do extrato: na fatura do cartão (credito), crédito não vira receita. */
  contaTipo?: string | null;
  /** Casas em que a linha pode virar pagamento de acerto. */
  casasParaAcerto?: CasaParaAcerto[];
  /** Outras contas que a pessoa importa; ausente quando o backend não tem transferência. */
  contasParaTransferencia?: ContaDeTransferencia[];
  /** Pessoas para o repasse sem escolher a conta. */
  pessoasParaRepasse?: PessoaParaRepasse[];
  onCadastrarConta: () => void;
  /** Grava a decisão; o pai recarrega a lista e decide se vai para a próxima. */
  onDecidir: (decisao: DecisaoMovimentoInput) => Promise<void>;
  onDesfazer: () => Promise<void>;
  /** P6: liga mais uma despesa a uma linha de saída que já tem despesa. */
  onLigar: (entrada: { compra_id: number; parcela?: number | null }) => Promise<void>;
  /** P6: liga de uma vez as despesas de uma sugestão por soma. */
  onLigarVarias: (entradas: { compra_id: number; parcela?: number }[]) => Promise<void>;
  /** P6: solta uma despesa da linha, sem apagá-la. */
  onSoltarDespesa: (compraId: number, parcela: number | null) => Promise<void>;
  /** Recarrega a linha (depois de juntar a despesa com outra). */
  onAtualizar?: () => void;
  /** Solta só esta linha da transferência; a outra ponta fica. */
  onSoltar: () => Promise<void>;
  irParaProxima: boolean;
  onAlternarProxima: (valor: boolean) => void;
};

const MOTIVOS: MotivoSemLancamento[] = ['transferencia', 'fatura', 'estorno', 'outro'];

function resumoDecisao(m: MovimentoRevisao): string {
  const d = m.decisao;
  if (!d) return '';
  if (d.tipo === 'compra') {
    const r = d.registro;
    // a descrição do estorno já começa com "Estorno:"
    if (r.estorno_de_id || r.estorno_a_identificar) return r.descricao || 'Estorno';
    const parcela = d.parcela && r.total_parcelas ? ` (parcela ${d.parcela} de ${r.total_parcelas})` : '';
    return `Despesa${r.categoria_nome ? ` em ${r.categoria_nome}` : ''}${r.descricao ? `: ${r.descricao}` : ''}${parcela}`;
  }
  if (d.tipo === 'compras') {
    const n = d.vinculos.length;
    return `${n} ${n === 1 ? 'despesa' : 'despesas'} · ${situacaoDosVinculos(d.diferenca)}`;
  }
  if (d.tipo === 'acerto') {
    const r = d.registro;
    return `Pagamento de acerto: ${r.de_nome} → ${r.para_nome} · ${r.casa_nome}`;
  }
  if (d.tipo === 'transferencia') {
    const r = d.registro;
    const diferenca = r.valor_outra_linha != null && Math.abs(r.valor_outra_linha) !== Math.abs(Number(m.valor));
    return `${textoDaSituacao(r)}${diferenca ? `. ${textoDaDiferenca(Number(m.valor), r.valor_outra_linha!)}` : ''}`.replace(/\.\./g, '.');
  }
  if (d.tipo === 'receita') {
    const r = d.registro;
    return `Receita${r.origem_nome ? ` (${r.origem_nome})` : ''}${r.descricao ? `: ${r.descricao}` : ''}`;
  }
  if (d.motivo === 'divida') {
    const rotulo = d.divida_antecipacao ? 'Quitação antecipada da dívida' : d.divida_parcela ? `Parcela ${d.divida_parcela} da dívida` : 'Crédito de dívida';
    return `${rotulo}${d.divida_descricao ? `: ${d.divida_descricao}` : ''}${d.nota ? ` (${d.nota})` : ''}`;
  }
  // a fatura que a saída pagou (back 3.62.0)
  const fatura = d.motivo === 'fatura' && d.fatura_paga ? `: ${rotuloDaFatura(d.fatura_paga)}` : '';
  const par = d.motivo === 'fatura' && d.par_fatura ? `. Junto com o ${textoDaOutraPonta(d.par_fatura)}` : '';
  return `${ROTULO_MOTIVO[d.motivo]}${fatura}${par}${d.nota ? ` (${d.nota})` : ''}`;
}

export function PainelMovimento({ movimento: m, contaId, nomes, formas, contaTipo = null, casasParaAcerto = [], contasParaTransferencia, pessoasParaRepasse = [], onCadastrarConta, onDecidir, onDesfazer, onLigar, onLigarVarias, onSoltarDespesa, onAtualizar, onSoltar, irParaProxima, onAlternarProxima }: Props) {
  const saida = ehSaida(m);
  const [modo, setModo] = useState<Modo>('escolher');
  const [sugestaoUsada, setSugestaoUsada] = useState<SugestaoMovimento | null>(null);
  const [chave, setChave] = useState<string | null>(m.candidatos.length === 1 ? chaveDoCandidato(m.candidatos[0]) : null);
  const candidato = m.candidatos.find((c) => chaveDoCandidato(c) === chave) ?? null;
  const [estorno, setEstorno] = useState<DecisaoMovimentoInput | null>(null);
  const [semCompra, setSemCompra] = useState(false); // "já lancei, mas não sei qual"
  const [acerto, setAcerto] = useState<DecisaoMovimentoInput | null>(null);
  // com um só pagamento parecido, ele já vem marcado
  const unicoPagamento = m.pagamentos_de_acerto?.length === 1 ? m.pagamentos_de_acerto[0] : null;
  function abrirAcerto() {
    setAcerto(unicoPagamento ? { acerto_pagamento_id: unicoPagamento.id } : null);
    setModo('acerto');
  }
  const comTransferencia = cabeTransferencia(contasParaTransferencia, contaTipo);
  const [transferencia, setTransferencia] = useState<DecisaoMovimentoInput | null>(null);
  const [escolhaDaTransferencia, setEscolhaDaTransferencia] = useState<EscolhaInicial>({ transferenciaId: null, contaId: null });
  function abrirTransferencia(s?: SugestaoMovimento) {
    const escolha = escolhaInicial(m, contasParaTransferencia ?? [], s);
    setEscolhaDaTransferencia(escolha);
    setTransferencia(decisaoDaEscolha(escolha));
    setModo('transferencia');
  }
  const [motivo, setMotivo] = useState<MotivoSemLancamento | null>(null);
  // pagamento de fatura: a fatura que a saída pagou (a sugerida, se a escolha for clara)
  const comFatura = cabeFaturaPaga(m, contaTipo);
  const faturaSugerida = m.sugestoes.find((s) => s.decisao === 'sem_lancamento' && s.motivo === 'fatura' && s.fatura_id != null);
  const [faturaId, setFaturaId] = useState<number | null>(
    faturaSugerida && 'fatura_id' in faturaSugerida ? faturaSugerida.fatura_id ?? null : null
  );
  // a outra ponta do mesmo pagamento (crédito no cartão ↔ saída na conta)
  const paresDeFatura = m.pares_de_fatura ?? [];
  const parSugerido = m.sugestoes.find((s) => s.decisao === 'sem_lancamento' && s.par_movimento_id != null);
  const [parId, setParId] = useState<number | null>(parSugerido && 'par_movimento_id' in parSugerido ? parSugerido.par_movimento_id ?? null : null);
  const parEscolhido = paresDeFatura.find((p) => p.movimento_id === parId) ?? null;
  // com par no cartão, a fatura é desse cartão; a escolhida de outro não vale (o back escolhe)
  const faturaValida = (id: number | null) =>
    id === null || !parEscolhido?.no_cartao || faturasDoPar(m.faturas_candidatas ?? [], parEscolhido).some((c) => c.fatura_id === id);
  function decisaoDeFatura(nota: string | null): DecisaoMovimentoInput {
    return {
      motivo: 'fatura',
      nota,
      // com par e nada marcado, o back escolhe a fatura do cartão do crédito
      ...(comFatura && (faturaId !== null ? faturaValida(faturaId) : parId === null) ? { fatura_id: faturaId } : {}),
      ...(parId !== null ? { par_movimento_id: parId } : {}),
    };
  }
  const [escolhaDivida, setEscolhaDivida] = useState<EscolhaDeDivida | null>(null);
  const [nota, setNota] = useState('');
  const [gravando, setGravando] = useState(false);
  const [outra, setOutra] = useState<{ compra_id: number; parcela?: number } | null>(null);
  const [buscando, setBuscando] = useState(false); // busca livre na linha ainda sem vínculo
  const [despesaBuscada, setDespesaBuscada] = useState<DespesaParaVincular | null>(null);
  const chaveDaCorrecao = useRef(new ChaveDeEnvio());

  async function gravar(decisao: DecisaoMovimentoInput) {
    setGravando(true);
    try {
      await onDecidir(decisao);
    } finally {
      setGravando(false);
    }
  }

  // A sugestão nunca grava sozinha: abre o passo correspondente já preenchido,
  // para a pessoa conferir e concluir.
  function usarSugestao(s: SugestaoMovimento) {
    if (s.decisao === 'sem_lancamento') {
      setMotivo(s.motivo);
      setNota(s.nota ?? '');
      if (s.fatura_id != null) setFaturaId(s.fatura_id);
      if (s.par_movimento_id != null) setParId(s.par_movimento_id);
      setModo('sem_lancamento');
      return;
    }
    if (s.decisao === 'acerto') {
      abrirAcerto();
      return;
    }
    if (s.decisao === 'transferencia') {
      abrirTransferencia(s);
      return;
    }
    if (s.decisao === 'vinculo') {
      setChave(chaveDoCandidato(s));
      setModo('vinculo');
      return;
    }
    setSugestaoUsada(s);
    setModo('criar');
  }

  const evidencia = (
    <View style={styles.evidencia}>
      <Text style={[styles.valor, saida ? styles.saida : styles.entrada]}>{formatCurrency(m.valor)}</Text>
      <Text style={styles.titulo}>{tituloDoMovimento(m)}</Text>
      {textoParcela(m) && <Text style={styles.detalhe}>{textoParcela(m)} · compra de {formatDate(m.data_lancamento)}</Text>}
      {m.acao && <Text style={styles.detalhe}>{m.acao}</Text>}
      <Text style={styles.detalhe}>
        {formatDate(dataReal(m))}
        {m.hora_lancamento ? ` às ${m.hora_lancamento}` : ''}
        {m.data_original && m.data_original !== m.data_lancamento ? ` · lançado em ${formatDate(m.data_lancamento)}` : ''}
      </Text>
      <Text style={styles.original}>No extrato: {m.descricao}</Text>
    </View>
  );

  const passoDaTransferencia = (
    <View style={styles.bloco}>
      <TransferenciaEntreContas
        movimento={m}
        contas={contasParaTransferencia ?? []}
        pessoas={pessoasParaRepasse}
        saida={saida}
        inicial={escolhaDaTransferencia}
        onEscolher={setTransferencia}
        onCadastrarConta={onCadastrarConta}
      />
      <Rodape
        podeConcluir={transferencia != null && !gravando}
        gravando={gravando}
        onConcluir={() => gravar(transferencia!)}
        onVoltar={() => setModo('escolher')}
        irParaProxima={irParaProxima}
        onAlternarProxima={onAlternarProxima}
      />
    </View>
  );

  // desfazer uma transferência mexe também na outra conta: confirma antes
  function desfazer() {
    if (m.decisao?.tipo !== 'transferencia') {
      onDesfazer();
      return;
    }
    confirmar(
      {
        titulo: m.decisao.registro.repasse ? 'Desfazer repasse' : 'Desfazer transferência',
        mensagem: textoDeDesfazer(m.decisao.registro),
        textoConfirmar: 'Desfazer',
      },
      () => { onDesfazer(); }
    );
  }

  // marcada antes só como "transferência": pode ganhar a outra conta
  const semOutraConta = comTransferencia && m.decisao?.tipo === 'sem_lancamento' && m.decisao.motivo === 'transferencia';

  if (m.status === 'resolvido' && modo === 'transferencia') {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        {evidencia}
        {passoDaTransferencia}
      </ScrollView>
    );
  }

  // corrige o valor da despesa achada na busca (edita, ou substitui se já foi
  // acertada) e liga a que ficou valendo à linha
  async function corrigirELigar(d: DespesaParaVincular) {
    setGravando(true);
    try {
      const idLigavel = await corrigirValorDaDespesa(d, Math.abs(Number(m.valor)), chaveDaCorrecao.current.obter({ id: d.id, valor: Math.abs(Number(m.valor)) }));
      await onLigar({ compra_id: idLigavel });
      chaveDaCorrecao.current.renovar();
      setOutra(null);
      setDespesaBuscada(null);
      setBuscando(false);
      setModo('escolher');
    } catch (e: unknown) {
      notificar('Não deu para corrigir o valor', mensagemDeErroAoSalvar(e));
    } finally {
      setGravando(false);
    }
  }

  async function ligarOutra(entrada: { compra_id: number; parcela?: number | null }) {
    setGravando(true);
    try {
      await onLigar(entrada);
      setOutra(null);
      setModo('escolher');
    } finally {
      setGravando(false);
    }
  }

  if (m.status === 'resolvido' && m.decisao?.tipo === 'compras' && modo === 'ligar_outra') {
    return (
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {evidencia}
        <Text style={styles.detalhe}>{situacaoDosVinculos(m.decisao.diferenca)}</Text>
        <LigarOutraDespesa movimentoId={m.id} onEscolher={setOutra} />
        <Pressable style={[styles.botao, (!outra || gravando) && styles.botaoDesabilitado]} disabled={!outra || gravando} onPress={() => ligarOutra(outra!)}>
          {gravando ? <ActivityIndicator color="#fff" /> : <Text style={styles.botaoTexto}>Ligar</Text>}
        </Pressable>
        <Pressable onPress={() => { setOutra(null); setModo('escolher'); }}>
          <Text style={styles.link}>‹ Voltar</Text>
        </Pressable>
      </ScrollView>
    );
  }

  if (m.status === 'resolvido' && m.decisao?.tipo === 'compras' && modo === 'criar_outra') {
    const faltante = valorParaCriar(m.decisao.diferenca);
    const pre = { ...preValoresDespesa(m, contaId, sugestaoParaFormulario(m), formas, contaTipo), totalParcelas: undefined };
    return (
      <View style={{ flex: 1 }}>
        <View style={styles.barraVoltar}>
          <Pressable onPress={() => setModo('escolher')}>
            <Text style={styles.link}>‹ Voltar</Text>
          </Pressable>
          <Text style={styles.detalhe}>{situacaoDosVinculos(m.decisao.diferenca)}</Text>
        </View>
        <NovaDespesa key={`o-${m.id}`} soCasasEmReais preValores={{ ...pre, ...(faltante != null ? { valorParcela: faltante } : {}), descricao: '' }} aoSalvar={(registro: { id: number }) => ligarOutra({ compra_id: registro.id })} />
      </View>
    );
  }

  // já marcada como pagamento de fatura: ligar, trocar ou soltar a fatura sem refazer a decisão
  const ehPagamentoDeFatura = comFatura && m.decisao?.tipo === 'sem_lancamento' && m.decisao.motivo === 'fatura' && 'fatura_paga' in m.decisao;
  async function salvarFaturaPaga() {
    setGravando(true);
    try {
      const { avisos } = await ligarFaturaPaga(m.id, faturaId);
      if (avisos.length > 0) notificar('Salvo', avisos.join('\n'));
      setModo('escolher');
      onAtualizar?.();
    } catch (e: unknown) {
      notificar('Não deu para salvar', mensagemDeErroAoSalvar(e));
    } finally {
      setGravando(false);
    }
  }

  if (m.status === 'resolvido' && modo === 'par_fatura' && m.decisao?.tipo === 'sem_lancamento') {
    const notaAtual = m.decisao.nota;
    return (
      <ScrollView contentContainerStyle={styles.container}>
        {evidencia}
        <OutraPontaDoPagamento pares={paresDeFatura} escolha={parId} onEscolher={setParId} />
        <Pressable
          style={[styles.botao, (parId === null || gravando) && styles.botaoDesabilitado]}
          disabled={parId === null || gravando}
          onPress={() => gravar({ motivo: 'fatura', nota: notaAtual, par_movimento_id: parId })}
        >
          {gravando ? <ActivityIndicator color="#fff" /> : <Text style={styles.botaoTexto}>Ligar</Text>}
        </Pressable>
        <Pressable onPress={() => setModo('escolher')}>
          <Text style={styles.link}>‹ Voltar</Text>
        </Pressable>
      </ScrollView>
    );
  }

  if (m.status === 'resolvido' && modo === 'fatura_paga') {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        {evidencia}
        <FaturaDoPagamento
          movimentoId={m.id}
          escolha={faturaId}
          onEscolher={setFaturaId}
        />
        <Pressable style={[styles.botao, gravando && styles.botaoDesabilitado]} disabled={gravando} onPress={salvarFaturaPaga}>
          {gravando ? <ActivityIndicator color="#fff" /> : <Text style={styles.botaoTexto}>Salvar</Text>}
        </Pressable>
        <Pressable onPress={() => setModo('escolher')}>
          <Text style={styles.link}>‹ Voltar</Text>
        </Pressable>
      </ScrollView>
    );
  }

  if (m.status === 'resolvido') {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        {evidencia}
        {m.decisao?.tipo === 'compras' ? (
          <View style={styles.resolvido}>
            <Text style={styles.resolvidoTitulo}>Resolvido</Text>
            {m.decisao.vinculos.map((v) => (
              <View key={`${v.compra_id}-${v.parcela ?? 0}`} style={styles.vinculo}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.resolvidoTexto}>{v.registro.descricao || v.registro.categoria_nome || 'Despesa'}</Text>
                  <Text style={styles.detalhe}>
                    {v.registro.valor != null ? formatCurrency(Math.abs(v.registro.valor)) : ''}
                    {v.parcela && v.registro.total_parcelas ? ` · parcela ${v.parcela} de ${v.registro.total_parcelas}` : ''} · {formatDate(v.registro.data)} · {v.registro.casa_nome}
                  </Text>
                </View>
                <Pressable disabled={gravando} onPress={() => onSoltarDespesa(v.compra_id, v.parcela)}>
                  <Text style={styles.link}>Soltar</Text>
                </Pressable>
              </View>
            ))}
            {onAtualizar && m.decisao.vinculos.length === 1 && (
              <JuntarDaLinha compraId={m.decisao.vinculos[0].compra_id} moeda="BRL" onJuntado={onAtualizar} />
            )}
            <Text style={styles.resolvidoTexto}>
              {formatCurrency(m.decisao.total_ligado)} de {formatCurrency(Math.abs(Number(m.valor)))} · {situacaoDosVinculos(m.decisao.diferenca)}
            </Text>
          </View>
        ) : (
          <View style={styles.resolvido}>
            <Text style={styles.resolvidoTitulo}>Resolvido</Text>
            <Text style={styles.resolvidoTexto}>{resumoDecisao(m)}</Text>
          </View>
        )}
        {m.decisao?.tipo === 'compras' && m.decisao.diferenca > 0 && (
          <SugestaoPorSoma movimentoId={m.id} onLigar={onLigarVarias} versao={`${m.decisao.vinculos.length}`} />
        )}
        {m.decisao?.tipo === 'compras' && (
          <View style={styles.opcoes}>
            <Pressable style={styles.opcao} onPress={() => setModo('ligar_outra')}>
              <Text style={styles.opcaoTitulo}>Ligar outra despesa</Text>
              <Text style={styles.opcaoTexto}>Uma compra já lançada que também está nesta linha.</Text>
            </Pressable>
            <Pressable style={styles.opcao} onPress={() => setModo('criar_outra')}>
              <Text style={styles.opcaoTitulo}>Criar despesa</Text>
              <Text style={styles.opcaoTexto}>Ainda não está no Tenência. O valor já vem com o que falta.</Text>
            </Pressable>
          </View>
        )}
        {m.decisao?.tipo === 'sem_lancamento' && m.decisao.motivo === 'fatura' && !m.decisao.par_fatura && paresDeFatura.length > 0 && (
          <Pressable style={styles.opcao} onPress={() => { setParId(paresDeFatura.length === 1 ? paresDeFatura[0].movimento_id : null); setModo('par_fatura'); }}>
            <Text style={styles.opcaoTitulo}>{paresDeFatura[0].no_cartao ? 'Ligar ao crédito no cartão' : 'Ligar à saída na conta'}</Text>
            <Text style={styles.opcaoTexto}>{paresDeFatura.length === 1 ? textoDaOutraPonta(paresDeFatura[0]) : `${paresDeFatura.length} linhas com o mesmo valor`}</Text>
          </Pressable>
        )}
        {ehPagamentoDeFatura && m.decisao?.tipo === 'sem_lancamento' && (
          <Pressable
            style={styles.opcao}
            onPress={() => {
              setFaturaId(m.decisao?.tipo === 'sem_lancamento' ? m.decisao.fatura_paga?.fatura_id ?? null : null);
              setModo('fatura_paga');
            }}
          >
            <Text style={styles.opcaoTitulo}>{m.decisao.fatura_paga ? 'Trocar a fatura' : 'Dizer qual fatura foi paga'}</Text>
            <Text style={styles.opcaoTexto}>A fatura soma os pagamentos e mostra quanto falta.</Text>
          </Pressable>
        )}
        {semOutraConta && (
          <Pressable style={styles.opcao} onPress={() => abrirTransferencia()}>
            <Text style={styles.opcaoTitulo}>Informar a outra conta</Text>
            <Text style={styles.opcaoTexto}>Hoje o saldo da outra conta não muda.</Text>
          </Pressable>
        )}
        {m.decisao?.tipo === 'transferencia' && <HistoricoDaTransferencia transferenciaId={m.decisao.transferencia_id} />}
        {m.decisao?.tipo === 'transferencia' && m.decisao.registro.valor_outra_linha != null && (
          <Pressable
            onPress={() =>
              confirmar(
                {
                  titulo: 'Soltar só esta linha',
                  mensagem: 'Ela volta para revisão. A linha da outra conta e a transferência continuam, e dá para ligar de novo.',
                  textoConfirmar: 'Soltar',
                },
                () => { onSoltar(); }
              )
            }
          >
            <Text style={styles.link}>Soltar só esta linha</Text>
          </Pressable>
        )}
        <Pressable onPress={desfazer}>
          <Text style={styles.link}>Desfazer e revisar de novo</Text>
        </Pressable>
        <Text style={styles.ajuda}>
          {m.decisao?.tipo === 'compra' && (m.decisao.registro.estorno_de_id || m.decisao.registro.estorno_a_identificar)
            ? 'Desfazer não apaga o estorno; para apagar, exclua em Despesas.'
            : m.decisao?.tipo === 'acerto'
              ? 'Desfazer não apaga o pagamento; para apagar, exclua no acerto da casa.'
              : m.decisao?.tipo === 'transferencia'
              ? 'Desfazer cancela a operação inteira e os saldos voltam.'
              : m.decisao?.tipo === 'compras'
              ? 'Desfazer solta todas as despesas desta linha; elas não são apagadas.'
              : m.decisao?.tipo === 'sem_lancamento' && m.decisao.par_fatura
              ? 'Desfazer volta as duas pontas (a da conta e a do cartão) para revisão.'
              : 'Desfazer não apaga a despesa ou receita criada.'}
        </Text>
      </ScrollView>
    );
  }

  if (modo === 'criar') {
    // fatura parcelada: a compra nasce com todas as parcelas e a linha liga à dela
    const aoSalvar = (registro: { id: number }) => gravar(saida ? decisaoDeCompra(registro.id, m) : { receita_id: registro.id });
    return (
      <View style={{ flex: 1 }}>
        <View style={styles.barraVoltar}>
          <Pressable onPress={() => setModo('escolher')}>
            <Text style={styles.link}>‹ Voltar</Text>
          </Pressable>
          <Text style={styles.detalhe}>
            {formatCurrency(m.valor)} · {tituloDoMovimento(m)}
          </Text>
        </View>
        {saida ? (
          <NovaDespesa key={`d-${m.id}`} soCasasEmReais preValores={preValoresDespesa(m, contaId, sugestaoUsada, formas, contaTipo)} aoSalvar={aoSalvar} />
        ) : (
          <NovaReceita key={`r-${m.id}`} soCasasEmReais preValores={preValoresReceita(m, contaId, sugestaoUsada)} aoSalvar={aoSalvar} />
        )}
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {evidencia}
      <Text style={styles.pergunta}>{perguntaDoMovimento(m)}</Text>

      {modo === 'escolher' && m.sugestoes.length > 0 && (
        <View style={styles.sugestoes}>
          <Text style={styles.sugestoesTitulo}>{m.sugestoes.length > 1 ? 'Sugestões (escolha uma)' : 'Sugestão'}</Text>
          {m.sugestoes.map((s, i) => (
            <View key={i} style={styles.sugestao}>
              <Text style={styles.sugestaoTexto}>{textoSugestao(s, nomes, !saida, m.pares_de_transferencia, m.pares_de_fatura)}</Text>
              <Pressable style={styles.botaoPequeno} onPress={() => usarSugestao(s)} disabled={gravando}>
                <Text style={styles.botaoPequenoTexto}>Revisar</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {modo === 'escolher' && saida && <SugestaoPorSoma movimentoId={m.id} onLigar={onLigarVarias} />}

      {modo === 'escolher' && (
        <View style={styles.opcoes}>
          {(saida || contaTipo !== 'credito') && (
            <Pressable style={styles.opcao} // sem tocar na sugestão, o formulário ainda usa a do mesmo tipo
              onPress={() => { setSugestaoUsada(sugestaoParaFormulario(m)); setModo('criar'); }}>
              <Text style={styles.opcaoTitulo}>{saida ? 'Criar despesa' : 'Criar receita'}</Text>
              <Text style={styles.opcaoTexto}>
                {textoParcela(m) ? `Ainda não está no Tenência. Cria a compra com as ${m.parcela_total} parcelas.` : 'Ainda não está no Tenência.'}
              </Text>
            </Pressable>
          )}
          {!saida && (
            <Pressable style={styles.opcao} onPress={() => setModo('estorno')}>
              <Text style={styles.opcaoTitulo}>É estorno de uma compra</Text>
              <Text style={styles.opcaoTexto}>O dinheiro de uma despesa voltou. O estorno fica ligado a ela.</Text>
            </Pressable>
          )}
          <Pressable style={styles.opcao} onPress={() => setModo('vinculo')}>
            <Text style={styles.opcaoTitulo}>Já lancei</Text>
            <Text style={styles.opcaoTexto}>
              {m.candidatos.length > 0
                ? `${m.candidatos.length} ${m.candidatos.length === 1 ? 'registro parecido' : 'registros parecidos'}`
                : 'Ligar a um registro que já existe.'}
            </Text>
          </Pressable>
          {cabePagamentoDeAcerto(m, casasParaAcerto, contaTipo) && (
            <Pressable style={styles.opcao} onPress={abrirAcerto}>
              <Text style={styles.opcaoTitulo}>Pagamento de acerto</Text>
              <Text style={styles.opcaoTexto}>{saida ? 'Você acertou contas com alguém da casa.' : 'Alguém da casa acertou contas.'}</Text>
            </Pressable>
          )}
          {comTransferencia && (
            <Pressable style={styles.opcao} onPress={() => abrirTransferencia()}>
              <Text style={styles.opcaoTitulo}>Transferência ou repasse</Text>
              <Text style={styles.opcaoTexto}>
                {saida ? 'O dinheiro foi para outra conta.' : 'O dinheiro veio de outra conta.'}
              </Text>
            </Pressable>
          )}
          <Pressable style={styles.opcao} onPress={() => { setEscolhaDivida(null); setModo('divida'); }}>
            <Text style={styles.opcaoTitulo}>{saida ? 'Parcela de empréstimo' : 'Crédito de dívida'}</Text>
            <Text style={styles.opcaoTexto}>
              {saida ? 'É a parcela de um empréstimo do banco debitada da conta.' : 'É o dinheiro de um empréstimo seu que caiu na conta.'}
            </Text>
          </Pressable>
          <Pressable style={styles.opcao} onPress={() => setModo('sem_lancamento')}>
            <Text style={styles.opcaoTitulo}>{saida ? 'Não é gasto' : 'Não é receita'}</Text>
            <Text style={styles.opcaoTexto}>{saida ? 'Transferência, fatura, estorno...' : 'Transferência, fatura ou outro motivo.'}</Text>
          </Pressable>
        </View>
      )}

      {modo === 'vinculo' && (
        <View style={styles.bloco}>
          {m.candidatos.length === 0 ? (
            <Text style={styles.ajuda}>
              Não encontramos {saida ? 'despesa' : 'receita ou estorno'} com o mesmo valor até 3 dias dessa data. Se o valor lançado
              foi outro, crie {saida ? 'a despesa' : 'a receita'} a partir daqui ou ajuste o lançamento antigo.
            </Text>
          ) : (
            m.candidatos.map((c) => (
              <Pressable key={chaveDoCandidato(c)} style={[styles.candidato, chave === chaveDoCandidato(c) && styles.candidatoAtivo]} onPress={() => setChave(chaveDoCandidato(c))}>
                <Text style={styles.candidatoTitulo}>{c.descricao || c.categoria_nome || rotuloDoCandidato(c, saida)}</Text>
                {!saida && c.tipo === 'compra' && <Text style={styles.detalhe}>Estorno já registrado</Text>}
                {c.parcela && c.total_parcelas && (
                  <Text style={styles.detalhe}>Parcela {c.parcela} de {c.total_parcelas} da compra de {formatDate(c.data)}</Text>
                )}
                {c.moeda_original && c.valor_original != null && (
                  <Text style={styles.detalhe}>
                    {formatarEmMoeda(c.valor_original, c.moeda_original)}
                    {c.conversao === 'estimada' ? ' · valor em reais estimado: ao vincular, passa a ser o do banco' : ' · confirmado'}
                  </Text>
                )}
                <Text style={styles.detalhe}>
                  {formatCurrency(Math.abs(c.valor))} · {formatDate(c.data)}
                  {c.dias_de_diferenca > 0 ? ` (${c.dias_de_diferenca} ${c.dias_de_diferenca === 1 ? 'dia' : 'dias'} de diferença)` : ''} · {c.casa_nome}
                  {c.categoria_nome ? ` · ${c.categoria_nome}` : ''}
                </Text>
              </Pressable>
            ))
          )}
          {saida && (
            <View style={styles.bloco}>
              {!buscando ? (
                <Pressable onPress={() => setBuscando(true)}>
                  <Text style={styles.link}>Não está aí? Buscar outra despesa</Text>
                </Pressable>
              ) : (
                <>
                  <LigarOutraDespesa movimentoId={m.id} onEscolher={setOutra} onDespesa={setDespesaBuscada} />
                  {despesaBuscada && diferencaDeValor(Number(m.valor), despesaBuscada.valor) !== 0 && (
                    <Text style={styles.detalhe}>
                      {podeCorrigirValor(despesaBuscada)
                        ? textoDaCorrecao(despesaBuscada, Number(m.valor), despesaBuscada.valor, formatCurrency)
                        : `Lançada por ${formatCurrency(despesaBuscada.valor)}; o banco cobrou ${formatCurrency(Math.abs(Number(m.valor)))}. Ligar mantém o valor lançado. Para corrigir uma despesa parcelada, exclua e lance de novo.`}
                    </Text>
                  )}
                  <Pressable style={[styles.botao, (!outra || gravando) && styles.botaoDesabilitado]} disabled={!outra || gravando} onPress={() => ligarOutra(outra!)}>
                    <Text style={styles.botaoTexto}>Ligar</Text>
                  </Pressable>
                  {despesaBuscada && podeCorrigirValor(despesaBuscada) && diferencaDeValor(Number(m.valor), despesaBuscada.valor) !== 0 && (
                    <Pressable style={[styles.botao, gravando && styles.botaoDesabilitado]} disabled={gravando} onPress={() => corrigirELigar(despesaBuscada)}>
                      <Text style={styles.botaoTexto}>Corrigir o valor e ligar</Text>
                    </Pressable>
                  )}
                </>
              )}
            </View>
          )}
          <Rodape
            podeConcluir={candidato != null && !gravando}
            gravando={gravando}
            onConcluir={() => gravar(decisaoDoCandidato(candidato!, m))}
            onVoltar={() => setModo('escolher')}
            irParaProxima={irParaProxima}
            onAlternarProxima={onAlternarProxima}
          />
        </View>
      )}

      {modo === 'estorno' && (
        <View style={styles.bloco}>
          {semCompra ? (
            <EstornoAIdentificar onEscolher={setEstorno} />
          ) : (
            <ComprasParaEstorno de={{ movimentoId: m.id }} onEscolher={setEstorno} />
          )}
          <Pressable
            onPress={() => {
              setEstorno(null);
              setSemCompra(!semCompra);
            }}
          >
            <Text style={styles.link}>{semCompra ? 'Escolher a compra' : 'Já lancei a compra, mas não sei qual é'}</Text>
          </Pressable>
          {!semCompra && (
            <Pressable
              onPress={() => {
                setEstorno(null);
                setMotivo('estorno');
                setModo('sem_lancamento');
              }}
            >
              <Text style={styles.link}>A compra não está lançada: só marcar a linha</Text>
            </Pressable>
          )}
          <Rodape
            podeConcluir={estorno != null && !gravando}
            gravando={gravando}
            onConcluir={() => gravar(estorno!)}
            onVoltar={() => {
              setEstorno(null);
              setSemCompra(false);
              setModo('escolher');
            }}
            irParaProxima={irParaProxima}
            onAlternarProxima={onAlternarProxima}
          />
        </View>
      )}

      {modo === 'acerto' && (
        <View style={styles.bloco}>
          <PagamentoDeAcerto movimento={m} casas={casasParaAcerto} saida={saida} onEscolher={setAcerto} />
          <Rodape
            podeConcluir={acerto != null && !gravando}
            gravando={gravando}
            onConcluir={() => gravar(acerto!)}
            onVoltar={() => setModo('escolher')}
            irParaProxima={irParaProxima}
            onAlternarProxima={onAlternarProxima}
          />
        </View>
      )}

      {modo === 'transferencia' && passoDaTransferencia}

      {modo === 'divida' && (
        <View style={styles.bloco}>
          <CreditoDeDivida saida={saida} contaId={contaId} escolha={escolhaDivida} onEscolher={setEscolhaDivida} />
          <Rodape
            podeConcluir={escolhaDivida !== null && (!saida || escolhaDivida.parcela !== null || escolhaDivida.antecipacaoId != null || escolhaDivida.entrada === true) && !gravando}
            gravando={gravando}
            onConcluir={() => gravar({ motivo: 'divida', divida_id: escolhaDivida!.dividaId, parcela: escolhaDivida!.parcela, antecipacao_id: escolhaDivida!.antecipacaoId ?? null, entrada: escolhaDivida!.entrada === true })}
            onVoltar={() => setModo('escolher')}
            irParaProxima={irParaProxima}
            onAlternarProxima={onAlternarProxima}
          />
        </View>
      )}

      {modo === 'sem_lancamento' && (
        <View style={styles.bloco}>
          {MOTIVOS.map((mot) => (
            <Pressable key={mot} style={[styles.candidato, motivo === mot && styles.candidatoAtivo]} onPress={() => setMotivo(mot)}>
              <Text style={styles.candidatoTitulo}>{ROTULO_MOTIVO[mot]}</Text>
            </Pressable>
          ))}
          {motivo === 'fatura' && (
            <OutraPontaDoPagamento pares={paresDeFatura} escolha={parId} onEscolher={setParId} />
          )}
          {comFatura && motivo === 'fatura' && (
            <FaturaDoPagamento
              movimentoId={m.id}
              candidatas={m.faturas_candidatas}
              escolha={faturaId}
              onEscolher={setFaturaId}
              soDoCartao={parEscolhido?.no_cartao ? parEscolhido.conta_id : null}
            />
          )}
          {comTransferencia && motivo === 'transferencia' && (
            <Text style={styles.ajuda}>
              Assim o saldo da outra conta não muda. Se ela está no Tenência, use "Transferência ou repasse".
            </Text>
          )}
          <TextInput style={styles.input} value={nota} onChangeText={setNota} placeholder="Observação (opcional)" />
          <Rodape
            podeConcluir={motivo != null && !gravando}
            gravando={gravando}
            onConcluir={() =>
              gravar(
                motivo === 'fatura'
                  ? decisaoDeFatura(nota.trim() || null)
                  : { motivo: motivo as Exclude<MotivoSemLancamento, 'divida'>, nota: nota.trim() || null }
              )
            }
            onVoltar={() => setModo('escolher')}
            irParaProxima={irParaProxima}
            onAlternarProxima={onAlternarProxima}
          />
        </View>
      )}

      {modo === 'escolher' && (
        <AlternarProxima irParaProxima={irParaProxima} onAlternarProxima={onAlternarProxima} />
      )}
    </ScrollView>
  );
}

function AlternarProxima({ irParaProxima, onAlternarProxima }: Pick<Props, 'irParaProxima' | 'onAlternarProxima'>) {
  return (
    <Pressable style={styles.alternar} onPress={() => onAlternarProxima(!irParaProxima)}>
      <Text style={styles.caixa}>{irParaProxima ? '☑' : '☐'}</Text>
      <Text style={styles.ajuda}>Ir para o próximo movimento ao concluir</Text>
    </Pressable>
  );
}

function Rodape(props: {
  podeConcluir: boolean;
  gravando: boolean;
  onConcluir: () => void;
  onVoltar: () => void;
} & Pick<Props, 'irParaProxima' | 'onAlternarProxima'>) {
  return (
    <View style={{ gap: 10, marginTop: 8 }}>
      <Pressable style={[styles.botao, !props.podeConcluir && styles.botaoDesabilitado]} onPress={props.onConcluir} disabled={!props.podeConcluir}>
        {props.gravando ? <ActivityIndicator color="#fff" /> : <Text style={styles.botaoTexto}>{props.irParaProxima ? 'Concluir e ir para o próximo' : 'Concluir'}</Text>}
      </Pressable>
      <AlternarProxima irParaProxima={props.irParaProxima} onAlternarProxima={props.onAlternarProxima} />
      <Pressable onPress={props.onVoltar}>
        <Text style={styles.link}>‹ Voltar</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container:         { padding: 20, gap: 12 },
  evidencia:         { gap: 2, backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 14 },
  valor:             { fontSize: 22, fontWeight: 'bold' },
  saida:             { color: cores.negativo },
  entrada:           { color: cores.positivo },
  titulo:            { fontSize: 16, fontWeight: '600', marginTop: 4 },
  detalhe:           { fontSize: 13, color: cores.textoMedio },
  original:          { fontSize: 12, color: cores.textoSuave, marginTop: 4 },
  pergunta:          { fontSize: 16, fontWeight: '600', marginTop: 4 },
  sugestoes:         { gap: 8, backgroundColor: cores.primariaSuave, borderRadius: raio.md, padding: 12 },
  sugestoesTitulo:   { fontSize: 12, color: cores.primaria, fontWeight: '600', textTransform: 'uppercase' },
  sugestao:          { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sugestaoTexto:     { flex: 1, fontSize: 14, color: cores.textoForte },
  botaoPequeno:      { backgroundColor: cores.primaria, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 12 },
  botaoPequenoTexto: { color: '#fff', fontWeight: '600', fontSize: 13 },
  opcoes:            { gap: 8 },
  opcao:             { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 14 },
  opcaoTitulo:       { fontSize: 15, fontWeight: '600' },
  opcaoTexto:        { fontSize: 13, color: cores.textoSuave, marginTop: 2 },
  bloco:             { gap: 8 },
  candidato:         { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12 },
  candidatoAtivo:    { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  candidatoTitulo:   { fontSize: 14, fontWeight: '500' },
  input:             { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12, fontSize: 15 },
  botao:             { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center' },
  botaoDesabilitado: { opacity: 0.5 },
  botaoTexto:        { color: '#fff', fontWeight: '600', fontSize: 15 },
  link:              { color: cores.primaria, fontSize: 14 },
  ajuda:             { fontSize: 13, color: cores.textoSuave },
  alternar:          { flexDirection: 'row', alignItems: 'center', gap: 8 },
  caixa:             { fontSize: 16, color: cores.primaria },
  resolvido:         { backgroundColor: cores.positivoSuave, borderRadius: raio.md, padding: 12, gap: 2 },
  resolvidoTitulo:   { fontSize: 12, color: cores.positivo, fontWeight: '600', textTransform: 'uppercase' },
  vinculo:           { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  resolvidoTexto:    { fontSize: 14, color: cores.textoForte },
  barraVoltar:       { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingTop: 12 },
});
