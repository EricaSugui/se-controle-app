import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, useFocusEffect } from 'expo-router';
import { MarcacaoFiscal, type MarcacaoAtual } from '@/src/components/domain/MarcacaoFiscal';
import { PacoteFiscal } from '@/src/components/domain/PacoteFiscal';
import { Sheet } from '@/src/components/ui/Sheet';
import { useNaturezasFiscais } from '@/src/hooks/useNaturezasFiscais';
import { useAuth } from '@/src/context/AuthContext';
import { getMembros } from '@/src/services/api/casas';
import { getDashboard } from '@/src/services/api/dashboard';
import { decidirDespesaFiscal, getRevisaoFiscal } from '@/src/services/api/fiscal';
import { casaInicial, nomeCasa, ordenarCasas, soEspacoPessoal } from '@/src/utils/casas';
import { competenciaAtual } from '@/src/utils/competencia';
import { notificar } from '@/src/utils/confirmar';
import { anosParaRevisao, nomeDaNatureza, pendenciasDoItem, ROTULO_PAIS, rotuloDoStatus } from '@/src/utils/fiscal';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { formatarEmMoeda } from '@/src/utils/moeda';
import { cores, raio } from '@/src/theme/tokens';
import { jornadaFiscalAtiva } from '@/src/utils/recursos';
import type { CasaDashboard, ItemRevisaoFiscal, MembroCasa, NaturezaFiscal, RevisaoFiscal, SituacaoRevisao } from '@/src/types';

// Revisar dedutíveis (P3, C4b): as despesas do ano que a categoria sugere
// como possivelmente dedutíveis, para a pessoa decidir de uma vez, perto da
// hora de declarar. Plano: se-controle-workspace, docs/planos/comprovantes.md,
// seção 13. Agnóstico por país: o catálogo vem da casa.

function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const ABAS: { situacao: SituacaoRevisao; rotulo: string; chave: 'pendentes' | 'dedutiveis' | 'nao_dedutiveis' }[] = [
  { situacao: 'pendentes', rotulo: 'Para revisar', chave: 'pendentes' },
  { situacao: 'dedutiveis', rotulo: 'Dedutíveis', chave: 'dedutiveis' },
  { situacao: 'nao_dedutiveis', rotulo: 'Não dedutíveis', chave: 'nao_dedutiveis' },
];

// Jornada escondida por padrão (01/12/2026): quem chega pelo endereço volta para Mais.
export default function ImpostoDeRendaScreen() {
  if (!jornadaFiscalAtiva) return <Redirect href="/(app)/mais" />;
  return <ImpostoDeRendaConteudo />;
}

function ImpostoDeRendaConteudo() {
  const { user } = useAuth();
  const { anos, padrao } = anosParaRevisao(hojeISO());
  const [casas, setCasas] = useState<CasaDashboard[]>([]);
  const [casaId, setCasaId] = useState<number | null>(null);
  const [ano, setAno] = useState(padrao);
  const [situacao, setSituacao] = useState<SituacaoRevisao>('pendentes');
  const [beneficiario, setBeneficiario] = useState<number | null>(null);
  const [membros, setMembros] = useState<MembroCasa[]>([]);
  const [revisao, setRevisao] = useState<RevisaoFiscal | null>(null);
  const [decidindo, setDecidindo] = useState<ItemRevisaoFiscal | null>(null);
  const [salvando, setSalvando] = useState(false);
  const catalogo = useNaturezasFiscais(casaId);

  useFocusEffect(
    useCallback(() => {
      getDashboard(competenciaAtual())
        .then((d) => {
          setCasas(d.casas);
          setCasaId((atual) => atual ?? casaInicial(d.casas, user?.casa_principal_id));
        })
        .catch((e: Error) => notificar('Erro', e.message));
    }, [user?.casa_principal_id])
  );

  const carregar = useCallback(() => {
    if (casaId == null) return;
    getRevisaoFiscal({ casaId, ano, situacao, beneficiarioId: beneficiario ?? undefined })
      .then(setRevisao)
      .catch((e: Error) => {
        notificar('Erro', e.message);
        setRevisao(null);
      });
  }, [casaId, ano, situacao, beneficiario]);

  useFocusEffect(
    useCallback(() => {
      setRevisao(null);
      carregar();
    }, [carregar])
  );

  useFocusEffect(
    useCallback(() => {
      if (casaId == null) return;
      setBeneficiario(null);
      getMembros(casaId).then(setMembros).catch(() => setMembros([]));
    }, [casaId])
  );

  async function salvar(item: ItemRevisaoFiscal, decisao: MarcacaoAtual) {
    setSalvando(true);
    try {
      await decidirDespesaFiscal(item.id, decisao);
      setDecidindo(null);
      carregar();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  const semCatalogo = catalogo != null && catalogo.naturezas.length === 0;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.intro}>
        A categoria só sugere o que pode ser dedutível. Aqui você decide, despesa por despesa, e diz para quem foi.
      </Text>

      {!soEspacoPessoal(casas) && (
        <View style={styles.chips}>
          {ordenarCasas(casas).map((c) => (
            <Pressable key={c.id} style={[styles.chip, casaId === c.id && styles.chipAtivo]} onPress={() => setCasaId(c.id)}>
              <Text style={[styles.chipTexto, casaId === c.id && styles.chipTextoAtivo]}>{nomeCasa(c)}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <Text style={styles.rotulo}>Ano</Text>
      <View style={styles.chips}>
        {anos.map((a) => (
          <Pressable key={a} style={[styles.chip, ano === a && styles.chipAtivo]} onPress={() => setAno(a)}>
            <Text style={[styles.chipTexto, ano === a && styles.chipTextoAtivo]}>{a}</Text>
          </Pressable>
        ))}
      </View>

      {semCatalogo ? (
        <Text style={styles.vazio}>
          O país desta casa ({catalogo ? ROTULO_PAIS[catalogo.pais] : ''}) ainda não tem regras de despesa dedutível. Dá para mudar o país em Mais → Gerenciar casas.
        </Text>
      ) : (
        <>
          {membros.length > 1 && (
            <>
              <Text style={styles.rotulo}>Beneficiário</Text>
              <View style={styles.chips}>
                <Pressable style={[styles.chip, beneficiario === null && styles.chipAtivo]} onPress={() => setBeneficiario(null)}>
                  <Text style={[styles.chipTexto, beneficiario === null && styles.chipTextoAtivo]}>Todos</Text>
                </Pressable>
                {membros.map((m) => (
                  <Pressable key={m.pessoa_id} style={[styles.chip, beneficiario === m.pessoa_id && styles.chipAtivo]} onPress={() => setBeneficiario(m.pessoa_id)}>
                    <Text style={[styles.chipTexto, beneficiario === m.pessoa_id && styles.chipTextoAtivo]}>{m.nome}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}

          <View style={styles.abas}>
            {ABAS.map((a) => {
              const ativa = situacao === a.situacao;
              return (
                <Pressable key={a.situacao} style={[styles.aba, ativa && styles.abaAtiva]} onPress={() => setSituacao(a.situacao)}>
                  <Text style={[styles.abaNumero, ativa && styles.abaTextoAtivo]}>{revisao?.resumo[a.chave] ?? '–'}</Text>
                  <Text style={[styles.abaRotulo, ativa && styles.abaTextoAtivo]}>{a.rotulo}</Text>
                </Pressable>
              );
            })}
          </View>

          {revisao == null ? (
            <ActivityIndicator style={styles.espaco} />
          ) : revisao.itens.length === 0 ? (
            <Text style={styles.vazio}>
              {situacao === 'pendentes' ? 'Nada para revisar neste ano. 🎉' : 'Nenhuma despesa nesta lista.'}
            </Text>
          ) : (
            revisao.itens.map((item) => <ItemDeRevisao key={item.id} item={item} naturezas={catalogo?.naturezas ?? []} aoDecidir={() => setDecidindo(item)} />)
          )}

          {casaId != null && revisao != null && (
            <PacoteFiscal
              casaId={casaId}
              ano={ano}
              beneficiarioId={beneficiario ?? undefined}
              beneficiarioNome={membros.find((m) => m.pessoa_id === beneficiario)?.nome}
              resumo={revisao.resumo}
            />
          )}
        </>
      )}

      <Sheet visivel={decidindo != null} titulo={decidindo?.descricao || decidindo?.categoria_nome || 'Despesa'} onFechar={() => setDecidindo(null)}>
        {decidindo && catalogo && (
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.sheetDetalhe}>
              {formatDate(decidindo.data)} · {decidindo.valor != null ? formatCurrency(decidindo.valor) : ''} · pago por {decidindo.pessoa_nome}
            </Text>
            <MarcacaoFiscal
              naturezas={catalogo.naturezas}
              membros={membros}
              categoriaId={null}
              atual={{
                fiscal_status: decidindo.fiscal_status,
                natureza_fiscal_id: decidindo.natureza_fiscal_id ?? decidindo.natureza_sugerida_id,
                beneficiario_id: decidindo.beneficiario_id,
              }}
              salvando={salvando}
              onSalvar={(d) => salvar(decidindo, d)}
            />
          </ScrollView>
        )}
      </Sheet>
    </ScrollView>
  );
}

function ItemDeRevisao({ item, naturezas, aoDecidir }: { item: ItemRevisaoFiscal; naturezas: NaturezaFiscal[]; aoDecidir: () => void }) {
  const pendencias = pendenciasDoItem(item);
  const natureza = nomeDaNatureza(naturezas, item.natureza_fiscal_id ?? item.natureza_sugerida_id);
  return (
    <View style={styles.item}>
      <View style={styles.itemTopo}>
        <View style={styles.itemTextos}>
          <Text style={styles.itemTitulo} numberOfLines={1}>{item.descricao || item.categoria_nome || 'Sem descrição'}</Text>
          <Text style={styles.itemDetalhe}>
            {formatDate(item.data)} · {item.categoria_nome ?? 'Sem categoria'} · pago por {item.pessoa_nome}
          </Text>
        </View>
        <View style={styles.itemValor}>
          <Text style={styles.itemValorTexto}>{item.valor != null ? formatCurrency(item.valor) : ''}</Text>
          {item.moeda_original && item.valor_original != null && (
            <Text style={styles.itemValorMoeda}>{formatarEmMoeda(item.valor_original, item.moeda_original)}{item.conversao === 'estimada' ? ' · estimado' : ''}</Text>
          )}
        </View>
      </View>

      <Text style={styles.itemFiscal}>
        {rotuloDoStatus(item.fiscal_status)}
        {item.fiscal_status === 'dedutivel' && natureza ? ` · ${natureza}` : ''}
        {item.fiscal_status === null && natureza ? ` · pode ser ${natureza.toLowerCase()}` : ''}
        {item.beneficiario_nome ? ` · para ${item.beneficiario_nome}` : ''}
        {` · ${item.comprovantes} ${item.comprovantes === 1 ? 'comprovante' : 'comprovantes'}`}
      </Text>
      {pendencias.length > 0 && <Text style={styles.itemPendencia}>Falta: {pendencias.join(', ')}</Text>}

      <Pressable onPress={aoDecidir} accessibilityRole="link">
        <Text style={styles.link}>{item.fiscal_status === null ? 'Decidir' : 'Mudar decisão'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container:       { padding: 24, gap: 12 },
  intro:           { fontSize: 14, color: cores.textoMedio },
  rotulo:          { fontSize: 13, color: cores.textoMedio, marginTop: 4 },
  chips:           { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip:            { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 14 },
  chipAtivo:       { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  chipTexto:       { fontSize: 14, color: cores.textoMedio },
  chipTextoAtivo:  { color: cores.primaria, fontWeight: '600' },
  abas:            { flexDirection: 'row', gap: 8, marginTop: 4 },
  aba:             { flex: 1, borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 10, alignItems: 'center' },
  abaAtiva:        { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  abaNumero:       { fontSize: 20, fontWeight: '700', color: cores.textoForte },
  abaRotulo:       { fontSize: 12, color: cores.textoMedio },
  abaTextoAtivo:   { color: cores.primaria },
  espaco:          { marginVertical: 24 },
  vazio:           { fontSize: 14, color: cores.textoSuave, marginVertical: 12 },
  item:            { backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 12, gap: 6 },
  itemTopo:        { flexDirection: 'row', gap: 12 },
  itemTextos:      { flex: 1 },
  itemTitulo:      { fontSize: 15, fontWeight: '600', color: cores.textoForte },
  itemDetalhe:     { fontSize: 12, color: cores.textoSuave, marginTop: 2 },
  itemValor:       { alignItems: 'flex-end' },
  itemValorTexto:  { fontSize: 15, fontWeight: '600', color: cores.textoForte },
  itemValorMoeda:  { fontSize: 11, color: cores.textoSuave },
  itemFiscal:      { fontSize: 13, color: cores.textoMedio },
  itemPendencia:   { fontSize: 12, color: cores.alerta },
  link:            { fontSize: 14, color: cores.primaria, fontWeight: '600' },
  sheetDetalhe:    { fontSize: 13, color: cores.textoSuave, marginBottom: 10 },
});
