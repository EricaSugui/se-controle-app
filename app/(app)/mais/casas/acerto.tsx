import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import {
  confirmarAcerto,
  getAcerto,
  registrarPagamentoAcerto,
  excluirPagamentoAcerto,
} from '@/src/services/api/acerto';
import { getMembros, updateCasa } from '@/src/services/api/casas';
import { CurrencyInput } from '@/src/components/ui/CurrencyInput';
import { DatePickerField } from '@/src/components/ui/DatePickerField';
import { useAuth } from '@/src/context/AuthContext';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { mensagemDeConfirmacaoDoAcerto } from '@/src/utils/acertoConfirmacao';
import { despesasParaMostrar, dicaDoAviso, rotuloDoMotivo } from '@/src/utils/avisoDoAcerto';
import { ChaveDeEnvio, mensagemDeErroAoSalvar } from '@/src/utils/chaveDeEnvio';
import { criarChaveIdempotencia } from '@/src/utils/acertoRelatorio';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { quemPagaQuem, type Transferencia } from '@/src/utils/quemPagaQuem';
import type { AcertoContas, AvisoAcerto, EixoAcerto, MembroCasa, PagamentoAcerto, SaldoAcertoPessoa } from '@/src/types';
import { useMoedas } from '@/src/context/MoedasContext';
import { SeletorDePessoa } from '@/src/components/ui/SeletorDePessoa';

const EIXOS: { valor: EixoAcerto; label: string }[] = [
  { valor: 'competencia', label: 'Mês da despesa' },
  { valor: 'caixa', label: 'Por parcela' },
];

// Meio centavo de tolerância — os valores chegam arredondados do backend.
const ZERO = 0.005;

function hojeISO(): string {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

export default function AcertoContasScreen() {
  const { moedaDaCasa } = useMoedas();
  const { id, nome } = useLocalSearchParams<{ id: string; nome: string }>();
  const navigation = useNavigation();
  const { user } = useAuth();
  const casaId = Number(id);

  const [acerto, setAcerto] = useState<AcertoContas | null>(null);
  const [membros, setMembros] = useState<MembroCasa[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // form de pagamento/adiantamento
  const [dePessoaId, setDePessoaId] = useState<number | null>(null);
  const [paraPessoaId, setParaPessoaId] = useState<number | null>(null);
  const [valor, setValor] = useState<number | null>(null);
  const [data, setData] = useState(hojeISO());
  const [observacao, setObservacao] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [confirmandoAcerto, setConfirmandoAcerto] = useState(false);
  const [chaveConfirmacao, setChaveConfirmacao] = useState<string | null>(null);

  const carregar = useCallback(() => {
    if (!casaId) return;
    setLoading(true);
    setError(null);
    Promise.all([getAcerto(casaId), getMembros(casaId)])
      .then(([acertoResp, membrosResp]) => {
        setAcerto(acertoResp);
        setMembros(membrosResp);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [casaId]);

  useFocusEffect(carregar);

  useFocusEffect(
    useCallback(() => {
      if (nome) navigation.setOptions({ title: `Acerto — ${nome}` });
    }, [nome, navigation])
  );

  // No caso comum (um devedor e um credor), pré-preenche a transferência.
  useEffect(() => {
    if (acerto == null || dePessoaId != null || paraPessoaId != null) return;
    const devedores = acerto.saldos.filter((s) => s.saldo < -ZERO);
    const credores = acerto.saldos.filter((s) => s.saldo > ZERO);
    if (devedores.length === 1 && credores.length === 1) {
      setDePessoaId(devedores[0].pessoa_id);
      setParaPessoaId(credores[0].pessoa_id);
    }
  }, [acerto, dePessoaId, paraPessoaId]);

  const rolagem = useRef<ScrollView>(null);
  // idempotência do pagamento: a mesma chave em toda tentativa de registrar estes dados
  const chaveDoPagamento = useRef(new ChaveDeEnvio()).current;
  const inicioDoPagamento = useRef(0);

  // leva a sugestão para o formulário; só grava quando a pessoa registrar
  function preencherPagamento(t: Transferencia) {
    setDePessoaId(t.de_pessoa_id);
    setParaPessoaId(t.para_pessoa_id);
    setValor(t.valor);
    rolagem.current?.scrollTo({ y: inicioDoPagamento.current, animated: true });
  }

  const souAdmin = membros.some((m) => m.pessoa_id === Number(user?.id) && m.papel === 'admin');

  async function mudarEixo(eixo: EixoAcerto) {
    if (acerto == null || eixo === acerto.acerto_eixo || !nome) return;
    try {
      await updateCasa(casaId, { nome, acerto_eixo: eixo });
      carregar();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    }
  }

  const podeRegistrar =
    dePessoaId != null && paraPessoaId != null && dePessoaId !== paraPessoaId &&
    valor != null && valor > 0 && data !== '' && !salvando;

  async function registrar() {
    if (dePessoaId == null || paraPessoaId == null || valor == null) return;
    setSalvando(true);
    try {
      const pagamento = {
        de_pessoa_id: dePessoaId,
        para_pessoa_id: paraPessoaId,
        valor,
        data,
        observacao: observacao.trim() || null,
      };
      await registrarPagamentoAcerto(casaId, pagamento, chaveDoPagamento.obter({ casaId, ...pagamento }));
      chaveDoPagamento.renovar();
      setValor(null);
      setObservacao('');
      carregar();
    } catch (e: unknown) {
      notificar('Erro', mensagemDeErroAoSalvar(e));
    } finally {
      setSalvando(false);
    }

  }

  function pedirConfirmacaoAcerto() {
    const moeda = moedaDaCasa(casaId);
    confirmar(
      {
        titulo: 'Confirmar acerto de contas',
        mensagem: mensagemDeConfirmacaoDoAcerto(quemPagaQuem(acerto?.saldos ?? []), (v) => formatCurrency(v, moeda)),
        textoConfirmar: 'Confirmar acerto',
        destrutivo: false,
      },
      confirmarAcertoAtual,
    );
  }

  async function confirmarAcertoAtual() {
    if (confirmandoAcerto) return;
    const chave = chaveConfirmacao ?? criarChaveIdempotencia();
    setChaveConfirmacao(chave);
    setConfirmandoAcerto(true);
    try {
      const relatorio = await confirmarAcerto(casaId, chave);
      setChaveConfirmacao(null);
      router.replace({
        pathname: '/(app)/mais/casas/acerto-detalhe',
        params: { id: casaId, acertoId: relatorio.id, nome },
      });
    } catch (e: unknown) {
      notificar(
        'Não foi possível confirmar o acerto',
        `${(e as Error).message} Você pode tentar novamente sem criar outro acerto.`,
      );
    } finally {
      setConfirmandoAcerto(false);
    }
  }

  function confirmarExcluir(pg: PagamentoAcerto) {
    confirmar(
      {
        titulo: 'Excluir pagamento',
        mensagem: `Desfazer o pagamento de ${formatCurrency(pg.valor, moedaDaCasa(casaId))} de ${pg.de_pessoa_nome} para ${pg.para_pessoa_nome}?`,
        textoConfirmar: 'Excluir',
      },
      async () => {
        try {
          await excluirPagamentoAcerto(casaId, pg.id);
          carregar();
        } catch (e: unknown) {
          notificar('Erro', (e as Error).message);
        }
      }
    );
  }

  function abrirAviso(aviso: AvisoAcerto) {
    if (aviso.tipo === 'meses_sem_combinado' || aviso.tipo === 'combinado_nao_soma_100') {
      router.push({ pathname: '/(app)/mais/casas/combinado', params: { id: casaId, nome } });
    } else if (aviso.tipo === 'compras_sem_meio') {
      router.push('/(app)/despesas');
    }
  }

  function situacao(s: SaldoAcertoPessoa): { texto: string; cor: string } {
    if (s.saldo > ZERO) return { texto: 'a receber', cor: '#2e7d32' };
    if (s.saldo < -ZERO) return { texto: 'a pagar', cor: '#c62828' };
    return { texto: 'em dia', cor: '#777' };
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (error || acerto == null) {
    return (
      <View style={styles.center}>
        <Text style={styles.erro}>{error ?? 'Não foi possível carregar o acerto.'}</Text>
        <Pressable onPress={carregar} style={styles.retry}>
          <Text style={styles.retryTexto}>Tentar novamente</Text>
        </Pressable>
      </View>
    );
  }

  // os avisos de despesa cancelada vêm junto, mas não são dinheiro pago
  const pagamentos = acerto.pagamentos.filter((pg) => pg.tipo !== 'estorno');
  const transferencias = quemPagaQuem(acerto.saldos);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={rolagem} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {acerto.avisos.map((aviso) => {
          const { itens, restantes } = despesasParaMostrar(aviso.despesas);
          const dica = dicaDoAviso(aviso.despesas);
          return (
            <View key={aviso.tipo} style={styles.aviso}>
              <Pressable onPress={() => abrirAviso(aviso)}>
                <Text style={styles.avisoTexto}>
                  {aviso.mensagem}
                  {aviso.tipo !== 'rateio_nao_soma_100' ? ' ›' : ''}
                </Text>
              </Pressable>
              {itens.map((d) => (
                <Pressable
                  key={d.compra_id}
                  style={styles.avisoDespesa}
                  onPress={() => router.push({ pathname: '/(app)/despesas/[id]', params: { id: d.compra_id } })}
                >
                  <Text style={styles.avisoDespesaTexto}>
                    {formatDate(d.data)} · {d.descricao} · {formatCurrency(d.valor, moedaDaCasa(casaId))} ›
                  </Text>
                  <Text style={styles.avisoDespesaMotivo}>{rotuloDoMotivo(d.motivo)}</Text>
                </Pressable>
              ))}
              {restantes > 0 && <Text style={styles.avisoDespesaMotivo}>e mais {restantes} — corrija estas e volte aqui</Text>}
              {dica && <Text style={styles.avisoDica}>{dica}</Text>}
            </View>
          );
        })}

        {transferencias.length === 0 && acerto.saldos.length > 0 && (
          <Text style={styles.resumo}>Contas em dia — ninguém deve nada.</Text>
        )}
        {transferencias.length > 0 && (
          <>
            <Text style={styles.secaoTitulo}>Quem paga quem</Text>
            <Text style={styles.hint}>
              Sugestão para zerar as contas. Toque em uma linha para preencher o registro do pagamento.
            </Text>
            {transferencias.map((t) => (
              <Pressable key={`${t.de_pessoa_id}-${t.para_pessoa_id}`} style={styles.card} onPress={() => preencherPagamento(t)}>
                <View style={styles.cardHeader}>
                  <Text style={styles.pessoaNome}>{t.de_nome} → {t.para_nome}</Text>
                  <Text style={styles.pessoaSaldo}>{formatCurrency(t.valor, moedaDaCasa(casaId))} ›</Text>
                </View>
              </Pressable>
            ))}
          </>
        )}

        <View style={styles.confirmacaoCard}>
          <Text style={styles.confirmacaoTitulo}>Salvar este acerto</Text>
          <Text style={styles.confirmacaoTexto}>
            Gere um relatório permanente com os valores e participantes deste momento.
            Depois da confirmação, o acerto não poderá ser cancelado.
          </Text>
          <Pressable
            style={[styles.botaoConfirmar, confirmandoAcerto && styles.botaoDesabilitado]}
            onPress={pedirConfirmacaoAcerto}
            disabled={confirmandoAcerto}
          >
            {confirmandoAcerto
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.botaoTexto}>Confirmar acerto e gerar relatório</Text>
            }
          </Pressable>
        </View>
        <Pressable
          style={styles.linkHistorico}
          onPress={() => router.push({ pathname: '/(app)/mais/casas/acertos', params: { id: casaId, nome } })}
        >
          <Text style={styles.linkCombinadoTexto}>Histórico de acertos confirmados ›</Text>
        </Pressable>

        <Text style={styles.secaoTitulo}>Saldo por pessoa</Text>
        {acerto.saldos.length === 0 && (
          <Text style={styles.vazio}>Nenhuma despesa nem pagamento entrou no acerto ainda.</Text>
        )}
        {acerto.saldos.map((s) => {
          const { texto, cor } = situacao(s);
          return (
            <View key={s.pessoa_id} style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.pessoaNome}>{s.nome}</Text>
                <Text style={[styles.pessoaSaldo, { color: cor }]}>
                  {formatCurrency(Math.abs(s.saldo), moedaDaCasa(casaId))} {texto}
                </Text>
              </View>
              <Text style={styles.detalhe}>
                Devido {formatCurrency(s.devido, moedaDaCasa(casaId))} · Desembolsou {formatCurrency(s.desembolsado, moedaDaCasa(casaId))}
              </Text>
              {(s.pagamentos_enviados > 0 || s.pagamentos_recebidos > 0) && (
                <Text style={styles.detalhe}>
                  Enviou {formatCurrency(s.pagamentos_enviados, moedaDaCasa(casaId))} · Recebeu {formatCurrency(s.pagamentos_recebidos, moedaDaCasa(casaId))}
                </Text>
              )}
            </View>
          );
        })}

        <Text style={styles.secaoTitulo} onLayout={(e) => { inicioDoPagamento.current = e.nativeEvent.layout.y; }}>Registrar pagamento</Text>
        <Text style={styles.hint}>
          Reembolso ou adiantamento — a transferência vira crédito que os gastos vão consumindo.
        </Text>

        <Text style={styles.label}>Quem pagou</Text>
        <SeletorDePessoa pessoas={membros.map((m) => ({ id: m.pessoa_id, nome: m.nome }))} valor={dePessoaId} titulo="Quem pagou" onChange={setDePessoaId} />

        <Text style={styles.label}>Quem recebeu</Text>
        <SeletorDePessoa pessoas={membros.map((m) => ({ id: m.pessoa_id, nome: m.nome }))} valor={paraPessoaId} titulo="Quem recebeu" onChange={setParaPessoaId} />
        {dePessoaId != null && dePessoaId === paraPessoaId && (
          <Text style={styles.alerta}>Quem pagou e quem recebeu devem ser pessoas diferentes.</Text>
        )}

        <Text style={styles.label}>Valor</Text>
        <CurrencyInput value={valor} onChange={setValor} />

        <Text style={styles.label}>Data</Text>
        <DatePickerField valor={data} onSelecionar={setData} />

        <Text style={styles.label}>Observação</Text>
        <TextInput
          style={styles.input}
          value={observacao}
          onChangeText={setObservacao}
          placeholder="Opcional — ex: adiantamento de julho"
        />

        <Pressable
          style={[styles.botao, !podeRegistrar && styles.botaoDesabilitado]}
          onPress={registrar}
          disabled={!podeRegistrar}
        >
          {salvando
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.botaoTexto}>Registrar pagamento</Text>
          }
        </Pressable>

        {(acerto.despesas_canceladas?.length ?? 0) > 0 && (
          <>
            <Text style={styles.secaoTitulo}>Despesas canceladas depois do acerto</Text>
            <Text style={styles.hint}>
              Já estavam num acerto confirmado e foram excluídas. Não são pagamentos: o saldo por pessoa já considera a exclusão.
            </Text>
            {acerto.despesas_canceladas!.map((d) => (
              <View key={d.compra_id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.pagamentoTitulo}>{d.descricao}</Text>
                  <Text style={styles.pagamentoValor}>{formatCurrency(d.valor, moedaDaCasa(casaId))}</Text>
                </View>
                <Text style={styles.detalhe}>{formatDate(d.data)}</Text>
              </View>
            ))}
          </>
        )}

        {pagamentos.length > 0 && (
          <>
            <Text style={styles.secaoTitulo}>Pagamentos registrados</Text>
            {pagamentos.map((pg) => (
              <View key={pg.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.pagamentoTitulo}>
                    {pg.de_pessoa_nome} → {pg.para_pessoa_nome}
                  </Text>
                  <Text style={styles.pagamentoValor}>{formatCurrency(pg.valor, moedaDaCasa(casaId))}</Text>
                </View>
                <View style={styles.cardHeader}>
                  <Text style={styles.detalhe}>
                    {formatDate(pg.data)}
                    {pg.observacao ? ` · ${pg.observacao}` : ''}
                  </Text>
                  <Pressable onPress={() => confirmarExcluir(pg)}>
                    <Text style={styles.excluir}>Excluir</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </>
        )}

        {acerto.meses.length > 0 && (
          <>
            <Text style={styles.secaoTitulo}>Extrato por mês</Text>
            {acerto.meses.map((m) => (
              <View key={m.mes} style={styles.card}>
                <Text style={styles.mesTitulo}>{m.mes}</Text>
                {m.por_pessoa.map((p) => (
                  <Text key={p.pessoa_id} style={styles.detalhe}>
                    {p.nome} — devido {formatCurrency(p.devido, moedaDaCasa(casaId))} · desembolsou {formatCurrency(p.desembolsado, moedaDaCasa(casaId))} ·{' '}
                    <Text style={{ color: p.acerto > ZERO ? '#2e7d32' : p.acerto < -ZERO ? '#c62828' : '#777', fontWeight: '600' }}>
                      {p.acerto >= 0 ? '+' : ''}{formatCurrency(p.acerto, moedaDaCasa(casaId))}
                    </Text>
                  </Text>
                ))}
              </View>
            ))}
          </>
        )}

        <Text style={styles.secaoTitulo}>Eixo do acerto</Text>
        <Text style={styles.hint}>
          Quando as compras entram no acerto: pelo valor cheio no mês da compra, ou pingando
          conforme as parcelas vencem. Compras podem sobrepor o padrão individualmente.
        </Text>
        <View style={styles.opcoesContainer}>
          {EIXOS.map((e) => (
            <Pressable
              key={e.valor}
              style={[
                styles.opcao,
                acerto.acerto_eixo === e.valor && styles.opcaoAtiva,
                !souAdmin && styles.opcaoBloqueada,
              ]}
              onPress={() => mudarEixo(e.valor)}
              disabled={!souAdmin}
            >
              <Text style={[styles.opcaoTexto, acerto.acerto_eixo === e.valor && styles.opcaoTextoAtivo]}>
                {e.label}
              </Text>
            </Pressable>
          ))}
        </View>
        {!souAdmin && <Text style={styles.hint}>Somente admins da casa alteram o eixo.</Text>}

        <Pressable
          style={styles.linkCombinado}
          onPress={() => router.push({ pathname: '/(app)/mais/casas/combinado', params: { id: casaId, nome } })}
        >
          <Text style={styles.linkCombinadoTexto}>Percentual de custeio (combinado do mês) ›</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center:             { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  container:          { padding: 16, gap: 8 },

  aviso:              { backgroundColor: '#fff8e1', borderRadius: 8, padding: 12 },
  avisoTexto:         { color: '#e65100', fontWeight: '600', fontSize: 14 },
  avisoDespesa:       { paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#e0c080', marginTop: 6 },
  avisoDespesaTexto:  { color: '#5d4037', fontSize: 13 },
  avisoDespesaMotivo: { color: '#8d6e63', fontSize: 12 },
  avisoDica:          { color: '#8d6e63', fontSize: 12, marginTop: 6 },

  resumo:             { fontSize: 16, fontWeight: '700', textAlign: 'center', marginVertical: 8 },

  confirmacaoCard:    { backgroundColor: '#e3f2fd', borderRadius: 8, padding: 12, gap: 6, marginVertical: 8 },
  confirmacaoTitulo:  { color: '#0d47a1', fontSize: 15, fontWeight: '700' },
  confirmacaoTexto:   { color: '#345', fontSize: 13, lineHeight: 18 },
  botaoConfirmar:     { backgroundColor: '#1565c0', borderRadius: 8, padding: 14, alignItems: 'center', marginTop: 4 },
  linkHistorico:      { paddingVertical: 4 },

  secaoTitulo:        { fontSize: 14, fontWeight: '600', color: '#555', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 16, marginBottom: 2 },
  vazio:              { color: '#888', textAlign: 'center', fontStyle: 'italic', paddingVertical: 8 },

  card:               { backgroundColor: '#f5f5f5', borderRadius: 8, padding: 12, gap: 4 },
  cardHeader:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  pessoaNome:         { fontSize: 15, fontWeight: '600', flexShrink: 1 },
  pessoaSaldo:        { fontSize: 15, fontWeight: '700' },
  detalhe:            { fontSize: 13, color: '#666' },

  pagamentoTitulo:    { fontSize: 14, fontWeight: '500', flexShrink: 1 },
  pagamentoValor:     { fontSize: 14, fontWeight: '600' },
  excluir:            { color: '#c62828', fontSize: 13 },

  mesTitulo:          { fontSize: 14, fontWeight: '700' },

  hint:               { fontSize: 12, color: '#999' },
  label:              { fontSize: 14, color: '#555', marginTop: 8 },
  alerta:             { fontSize: 13, color: '#c62828', marginTop: 4 },
  input:              { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, fontSize: 16 },

  opcoesContainer:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opcao:              { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14 },
  opcaoAtiva:         { borderColor: '#1565c0', backgroundColor: '#e3f2fd' },
  opcaoBloqueada:     { opacity: 0.6 },
  opcaoTexto:         { fontSize: 14, color: '#555' },
  opcaoTextoAtivo:    { color: '#1565c0', fontWeight: '600' },

  botao:              { backgroundColor: '#1565c0', borderRadius: 8, padding: 14, alignItems: 'center', marginTop: 12 },
  botaoDesabilitado:  { opacity: 0.5 },
  botaoTexto:         { color: '#fff', fontWeight: '600', fontSize: 15 },

  linkCombinado:      { marginTop: 12, paddingVertical: 8 },
  linkCombinadoTexto: { color: '#1565c0', fontSize: 14, fontWeight: '600' },

  erro:               { color: '#c62828', textAlign: 'center', padding: 16 },
  retry:              { padding: 10 },
  retryTexto:         { color: '#1565c0' },
});
