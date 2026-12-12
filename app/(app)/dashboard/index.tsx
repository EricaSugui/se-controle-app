import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useDashboard } from '@/src/hooks/useDashboard';
import { useBreakpoint } from '@/src/hooks/useBreakpoint';
import { useHover } from '@/src/hooks/useHover';
import { MonthPicker } from '@/src/components/ui/MonthPicker';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { OnboardingChecklist } from '@/src/components/domain/OnboardingChecklist';
import { CartaoInstalarNoIphone } from '@/src/components/domain/InstalarNoIphone';
import { getStatusDespesasFixas } from '@/src/services/api/despesasFixas';
import { getStatusReceitasFixas } from '@/src/services/api/receitasFixas';
import { getRepasses } from '@/src/services/api/repasses';
import { competenciaAtual } from '@/src/utils/competencia';
import { formatCurrency } from '@/src/utils/formatters';
import { SeletorMoedaEmFoco } from '@/src/components/ui/SeletorMoedaEmFoco';
import { useMoedaEmFoco } from '@/src/context/MoedasContext';
import { cores, raio } from '@/src/theme/tokens';
import { useAuth } from '@/src/context/AuthContext';
import { nomeCasa, ordenarCasas } from '@/src/utils/casas';

const EIXOS: { valor: 'caixa' | 'competencia'; label: string }[] = [
  { valor: 'caixa', label: 'Caixa' },
  { valor: 'competencia', label: 'Competência' },
];

export default function DashboardScreen() {
  const { user } = useAuth();
  const [competencia, setCompetencia] = useState(competenciaAtual);
  const [eixo, setEixo] = useState<'caixa' | 'competencia'>('caixa');
  const [seletorVisivel, setSeletorVisivel] = useState(false);
  const [alertas, setAlertas] = useState(0);
  const [recebimentosAtrasados, setRecebimentosAtrasados] = useState(0);
  const [repasses, setRepasses] = useState({ paraConfirmar: 0, contestados: 0 });
  // Acima de 768px os 4 resumos cabem lado a lado; abaixo, viram linhas.
  const { compacto } = useBreakpoint();
  const { moedaEmFoco } = useMoedaEmFoco();
  const state = useDashboard(competencia, eixo, user?.casa_principal_id ?? undefined);

  useFocusEffect(
    useCallback(() => {
      getStatusDespesasFixas()
        .then((itens) =>
          setAlertas(itens.filter((i) => i.status === 'em_atraso' || i.status === 'vencendo_hoje').length)
        )
        .catch(() => setAlertas(0));
      getStatusReceitasFixas()
        .then((itens) =>
          setRecebimentosAtrasados(itens.filter((i) => i.status === 'atrasado').length)
        )
        .catch(() => setRecebimentosAtrasados(0));
      getRepasses()
        .then((r) =>
          setRepasses({
            paraConfirmar: r.para_responder.filter((i) => !i.contestado).length,
            contestados: r.aguardando.filter((i) => i.contestado).length,
          })
        )
        .catch(() => setRepasses({ paraConfirmar: 0, contestados: 0 }));
    }, [])
  );

  if (state.status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{state.error}</Text>
      </View>
    );
  }

  const { data } = state;

  // nenhuma soma mistura moedas: os totais são das casas na moeda em foco
  const casasNoFoco = data.casas.filter((c) => (c.moeda ?? 'BRL') === moedaEmFoco);
  const receitas_total = casasNoFoco.reduce((acc, c) => acc + c.receitas_total, 0);
  const gastos_total = casasNoFoco.reduce((acc, c) => acc + c.gastos_total, 0);
  const saldo = casasNoFoco.reduce((acc, c) => acc + c.saldo_casa, 0);
  const minhaParte = data.minha_parte_por_moeda?.[moedaEmFoco] ?? (moedaEmFoco === 'BRL' ? data.minha_parte_total : 0);

  return (
    <>
      <ScrollView contentContainerStyle={styles.container}>
        {/* No desktop competência e eixo dividem a linha; empilhados sobra
            uma faixa vazia enorme antes do primeiro dado. */}
        <View style={[styles.cabecalho, !compacto && styles.cabecalhoLargo]}>
          <Pressable onPress={() => setSeletorVisivel(true)} style={styles.competenciaBotao}>
            <Text style={styles.competencia}>{data.competencia}</Text>
            <Text style={styles.competenciaHint}>▼ trocar mês</Text>
          </Pressable>

          <View style={styles.eixoBloco}>
            <View style={styles.eixoRow}>
              {EIXOS.map((e) => (
                <OpcaoEixo
                  key={e.valor}
                  label={e.label}
                  ativo={eixo === e.valor}
                  onPress={() => setEixo(e.valor)}
                />
              ))}
            </View>
            <Text style={styles.eixoHint}>
              {eixo === 'caixa'
                ? 'Caixa: parcelas que saem do bolso neste mês'
                : 'Competência: despesas decididas neste mês'}
            </Text>
          </View>
        </View>

        {alertas > 0 && (
          <Alerta
            tom="negativo"
            texto={
              alertas === 1
                ? '1 conta fixa vencendo ou em atraso'
                : `${alertas} contas fixas vencendo ou em atraso`
            }
            onPress={() => router.push('/(app)/mais/despesas-fixas')}
          />
        )}

        {recebimentosAtrasados > 0 && (
          <Alerta
            tom="positivo"
            texto={
              recebimentosAtrasados === 1
                ? '1 recebimento atrasado'
                : `${recebimentosAtrasados} recebimentos atrasados`
            }
            onPress={() => router.push('/(app)/mais/receitas-fixas')}
          />
        )}

        {repasses.paraConfirmar > 0 && (
          <Alerta
            tom="positivo"
            texto={repasses.paraConfirmar === 1 ? '1 repasse esperando sua confirmação' : `${repasses.paraConfirmar} repasses esperando sua confirmação`}
            onPress={() => router.push('/(app)/mais/repasses' as Href)}
          />
        )}

        {repasses.contestados > 0 && (
          <Alerta
            tom="negativo"
            texto={repasses.contestados === 1 ? '1 repasse contestado' : `${repasses.contestados} repasses contestados`}
            onPress={() => router.push('/(app)/mais/repasses' as Href)}
          />
        )}

        {/* só no iPhone ou iPad, pelo navegador, para quem ainda não tem o app na tela de início */}
        <CartaoInstalarNoIphone />

        <OnboardingChecklist
          casa={data.casas[0]}
          casaPrincipalConfigurada={user?.casa_principal_id != null}
          competencia={competencia}
        />

        <SeletorMoedaEmFoco />
        <View style={[styles.resumo, !compacto && styles.resumoGrid]}>
          <ResumoItem label="Receitas" valor={receitas_total} cor={cores.positivo} card={!compacto} />
          <ResumoItem label="Gastos" valor={gastos_total} cor={cores.negativo} card={!compacto} />
          <ResumoItem label="Minha parte" valor={minhaParte} cor={cores.alerta} card={!compacto} />
          <ResumoItem
            label="Saldo"
            valor={saldo}
            cor={saldo >= 0 ? cores.positivo : cores.negativo}
            card={!compacto}
          />
        </View>

        <Text style={styles.secao}>Casas</Text>
        {data.casas.length === 0 && (
          <EmptyState
            titulo="Você ainda não participa de uma casa"
            descricao="Crie uma casa ou aceite um convite para começar a organizar suas despesas."
            acaoLabel="Gerenciar casas"
            onAcao={() => router.push('/(app)/mais/casas')}
          />
        )}
        {/* flexWrap resolve a grade sozinho: com flexBasis 260 cabe 1 card no
            celular e 3-4 no desktop, sem precisar de breakpoint. */}
        <View style={styles.casasGrid}>
          {ordenarCasas(data.casas).map((casa) => (
            <View key={casa.id} style={styles.casa}>
              <Text style={styles.casaNome}>{nomeCasa(casa)}</Text>
              <LinhaCasa label="Receitas" valor={formatCurrency(casa.receitas_total, casa.moeda)} />
              <LinhaCasa label="Despesas" valor={formatCurrency(casa.gastos_total, casa.moeda)} />
              <LinhaCasa label="Saldo" valor={formatCurrency(casa.saldo_casa, casa.moeda)} />
              {/* No espaço pessoal tudo é da pessoa: "minha parte" e custeio
                  seriam sempre o total e 100%. */}
              {!casa.pessoal && (
                <>
                  <LinhaCasa label="Minha parte" valor={formatCurrency(casa.minha_parte, casa.moeda)} />
                  <LinhaCasa label="Custeio" valor={`${casa.percentual_custeio}%`} />
                </>
              )}
            </View>
          ))}
        </View>
      </ScrollView>

      <MonthPicker
        visivel={seletorVisivel}
        valor={competencia}
        onSelecionar={setCompetencia}
        onFechar={() => setSeletorVisivel(false)}
      />
    </>
  );
}

function OpcaoEixo({ label, ativo, onPress }: { label: string; ativo: boolean; onPress: () => void }) {
  const { hover, hoverProps } = useHover();

  return (
    <Pressable
      {...hoverProps}
      style={[styles.eixoOpcao, hover && !ativo && styles.eixoOpcaoHover, ativo && styles.eixoOpcaoAtiva]}
      onPress={onPress}
    >
      <Text style={[styles.eixoTexto, ativo && styles.eixoTextoAtivo]}>{label}</Text>
    </Pressable>
  );
}

function Alerta({
  tom,
  texto,
  onPress,
}: {
  tom: 'negativo' | 'positivo';
  texto: string;
  onPress: () => void;
}) {
  const { hover, hoverProps } = useHover();
  const negativo = tom === 'negativo';

  return (
    <Pressable
      {...hoverProps}
      style={[
        styles.alerta,
        { backgroundColor: negativo ? cores.negativoSuave : cores.positivoSuave },
        hover && styles.alertaHover,
      ]}
      onPress={onPress}
    >
      <Text style={[styles.alertaTexto, { color: negativo ? cores.negativo : cores.positivo }]}>
        {texto} ›
      </Text>
    </Pressable>
  );
}

function ResumoItem({
  label,
  valor,
  cor,
  card,
}: {
  label: string;
  valor: number;
  cor: string;
  card: boolean;
}) {
  const { formatar } = useMoedaEmFoco();
  return (
    <View style={card ? styles.resumoCard : styles.resumoLinha}>
      <Text style={styles.resumoLabel}>{label}</Text>
      <Text style={[styles.resumoValor, card && styles.resumoValorCard, { color: cor }]}>
        {formatar(valor)}
      </Text>
    </View>
  );
}

function LinhaCasa({ label, valor }: { label: string; valor: string }) {
  return (
    <View style={styles.casaLinha}>
      <Text style={styles.casaLabel}>{label}</Text>
      <Text style={styles.casaValor}>{valor}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center:             { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container:          { padding: 16, gap: 12 },

  cabecalho:          { gap: 12 },
  cabecalhoLargo:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },

  competenciaBotao:   { alignItems: 'center' },
  competencia:        { fontSize: 20, fontWeight: 'bold' },
  competenciaHint:    { fontSize: 12, color: cores.textoSuave, marginTop: 2 },

  eixoBloco:          { gap: 6 },
  eixoRow:            { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  eixoOpcao:          { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 16 },
  eixoOpcaoHover:     { backgroundColor: cores.fundoHover },
  eixoOpcaoAtiva:     { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  eixoTexto:          { fontSize: 13, color: cores.textoMedio },
  eixoTextoAtivo:     { color: cores.primaria, fontWeight: '600' },
  eixoHint:           { fontSize: 12, color: cores.textoSuave, textAlign: 'center' },

  alerta:             { borderRadius: raio.md, padding: 12 },
  alertaHover:        { opacity: 0.85 },
  alertaTexto:        { fontWeight: '600', fontSize: 14, textAlign: 'center' },

  resumo:             { backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 16, gap: 8 },
  // Some a caixa cinza: no desktop cada resumo vira seu próprio card.
  resumoGrid:         { backgroundColor: 'transparent', padding: 0, flexDirection: 'row', gap: 12 },
  resumoLinha:        { flexDirection: 'row', justifyContent: 'space-between' },
  resumoCard:         { flex: 1, backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 14, gap: 4 },
  resumoLabel:        { fontSize: 14, color: cores.textoMedio },
  resumoValor:        { fontSize: 14, fontWeight: '600' },
  resumoValorCard:    { fontSize: 20 },

  secao:              { fontSize: 16, fontWeight: 'bold', marginTop: 8 },
  casasGrid:          { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  casa:               { flexGrow: 1, flexBasis: 260, backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 12, gap: 4 },
  casaNome:           { fontSize: 15, fontWeight: '600', marginBottom: 2 },
  casaLinha:          { flexDirection: 'row', justifyContent: 'space-between' },
  casaLabel:          { fontSize: 13, color: cores.textoMedio },
  casaValor:          { fontSize: 13, color: cores.textoForte },
  error:              { color: cores.negativo, textAlign: 'center', padding: 16 },
});
