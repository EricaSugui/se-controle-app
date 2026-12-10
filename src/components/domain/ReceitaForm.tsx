import { alturaCampo } from '@/src/theme/tokens';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MonthPicker } from '@/src/components/ui/MonthPicker';
import { DatePickerField } from '@/src/components/ui/DatePickerField';
import { CurrencyInput } from '@/src/components/ui/CurrencyInput';
import { useMoedaDaCasa } from '@/src/context/MoedasContext';
import { competenciaDaData } from '@/src/utils/competencia';
import { soEspacoPessoal } from '@/src/utils/casas';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { brutoDaReceita } from '@/src/utils/receita';
import {
  aplicarSugestaoEm,
  confirmarManual,
  nomeDaMoeda,
  contasDaMoeda,
  moedaDaConta,
  opcoesDeMoeda,
  SEM_MOEDA,
  simboloDaMoeda,
  textoFonteCotacao,
  type CamposMoeda,
} from '@/src/utils/moeda';
import { useCotacaoSugerida } from '@/src/hooks/useCotacaoSugerida';
import type { CartaoConta, CasaDashboard, MembroCasa, MoedaEstrangeira, OrigemReceita } from '@/src/types';
import { SeletorDeCasa } from '@/src/components/ui/SeletorDeCasa';
import { SeletorDePessoa } from '@/src/components/ui/SeletorDePessoa';

// 'herdar' = não enviar conta_destino_id no payload (o backend herda o default
// do contrato vinculado); null = enviar null explícito ("sem conta").
export type ContaDestinoSelecao = number | null | 'herdar';

// Campos de moeda (P2b-2): em outra moeda, valorOriginal é o líquido na
// moeda e valorLiquido, o que entrou em reais (o oficial).
export type ReceitaFormValues = CamposMoeda & {
  casaId: number | null;
  pessoaId: number | null;
  origemId: number | null;
  observacao: string;
  valorBruto: number | null;
  descontos: number | null;
  valorLiquido: number | null;
  data: string;
  competencia: string;
  contaDestino: ContaDestinoSelecao;
};

type Props = {
  values: ReceitaFormValues;
  onChange: (values: ReceitaFormValues) => void;
  casas: CasaDashboard[];
  membros: MembroCasa[];
  origens: OrigemReceita[];
  contas: CartaoConta[]; // candidatas a conta de destino (debito/aplicacao)
  vinculadaAFixa?: boolean; // exibe a opção "Padrão do contrato"
};

export function ReceitaForm({ values, onChange, casas, membros, origens, contas, vinculadaAFixa = false }: Props) {
  const [seletorCompetenciaVisivel, setSeletorCompetenciaVisivel] = useState(false);
  // o líquido vem primeiro (é o que entrou na conta); os descontos são opcionais e dão o bruto
  const [comDescontos, setComDescontos] = useState((values.descontos ?? 0) > 0);
  useEffect(() => {
    // receita aberta para edição, ou preenchida depois, que já tem descontos
    if ((values.descontos ?? 0) > 0) setComDescontos(true);
  }, [values.descontos]);
  const noEspacoPessoal = casas.find((c) => c.id === values.casaId)?.pessoal === true;

  // No espaço pessoal, ou numa casa com uma só pessoa, quem recebeu é sempre ela: preenche
  // sozinho, já que o campo "Quem recebeu" não aparece.
  const semEscolhaDePessoa = noEspacoPessoal || membros.length === 1;
  useEffect(() => {
    if (semEscolhaDePessoa && membros.length === 1 && values.pessoaId !== membros[0].pessoa_id) {
      onChange({ ...values, pessoaId: membros[0].pessoa_id });
    }
  }, [semEscolhaDePessoa, membros, values, onChange]);

  function set<K extends keyof ReceitaFormValues>(key: K, value: ReceitaFormValues[K]) {
    onChange({ ...values, [key]: value });
  }

  // Outra moeda (P2b-2): a cotação de entrada chega depois de escolher a
  // moeda; só preenche o valor em reais se ele ainda está vazio.
  const moedaDaCasa = useMoedaDaCasa(values.casaId);
  const { cotacao } = useCotacaoSugerida(values.casaId, values.moedaOriginal, 'entrada');
  // a conta de destino tem de ser da moeda da casa: trocar de casa solta a de outra moeda
  useEffect(() => {
    const atual = typeof values.contaDestino === 'number' ? contas.find((c) => c.id === values.contaDestino) : undefined;
    if (atual && moedaDaConta(atual) !== moedaDaCasa) onChange({ ...values, contaDestino: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moedaDaCasa, contas]);
  useEffect(() => {
    if (!values.moedaOriginal || !cotacao || values.valorLiquido != null) return;
    const novo = aplicarSugestaoEm(values, 'valorLiquido', cotacao, moedaDaCasa);
    if (novo.valorLiquido !== values.valorLiquido) onChange(novo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cotacao]);

// trocou de casa e a moeda do lançamento ficou igual à da casa: volta a ser lançamento na moeda da casa
  useEffect(() => {
    if (values.moedaOriginal && values.moedaOriginal === moedaDaCasa) onChange({ ...values, ...SEM_MOEDA });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moedaDaCasa]);

  function escolherMoeda(codigo: MoedaEstrangeira | null) {
    if (codigo === values.moedaOriginal) return;
    if (codigo === null) {
      onChange({ ...values, ...SEM_MOEDA });
      return;
    }
    // em outra moeda, bruto e descontos em reais não fazem sentido
    onChange({ ...values, moedaOriginal: codigo, conversao: 'estimada', conversaoFonte: null, valorBruto: null, descontos: null });
  }

  function alterarLiquidoOuDescontos(liquido: number | null, descontos: number | null) {
    onChange({ ...values, valorLiquido: liquido, descontos, valorBruto: brutoDaReceita(liquido, descontos) });
  }

  function alternarDescontos() {
    if (comDescontos) alterarLiquidoOuDescontos(values.valorLiquido, null);
    setComDescontos(!comDescontos);
  }

  return (
    <View style={styles.form}>
      {/* "Lançar em": o espaço pessoal ("Pessoal") não deve ser lido como casa. */}
      {/* Quem só tem o espaço pessoal não vê a escolha (já vem selecionado). */}
      {!soEspacoPessoal(casas) && (
        <>
          <Text style={styles.label}>Lançar em</Text>
          <SeletorDeCasa casas={casas} valor={values.casaId} titulo="Lançar em" onChange={(id) => onChange({ ...values, casaId: id, pessoaId: null })} />
        </>
      )}

      {values.casaId != null && !semEscolhaDePessoa && membros.length > 0 && (
        <>
          <Text style={styles.label}>Quem recebeu</Text>
          <SeletorDePessoa pessoas={membros.map((m) => ({ id: m.pessoa_id, nome: m.nome }))} valor={values.pessoaId} titulo="Quem recebeu" opcaoSemPessoa="A casa" onChange={(id) => set('pessoaId', id)} />
        </>
      )}

      {origens.length > 0 && (
        <>
          <Text style={styles.label}>Origem</Text>
          <View style={styles.opcoesContainer}>
            <Pressable
              style={[styles.opcao, values.origemId === null && styles.opcaoAtiva]}
              onPress={() => set('origemId', null)}
            >
              <Text style={[styles.opcaoTexto, values.origemId === null && styles.opcaoTextoAtivo]}>
                Nenhuma
              </Text>
            </Pressable>
            {origens.map((o) => (
              <Pressable
                key={o.id}
                style={[styles.opcao, values.origemId === o.id && styles.opcaoAtiva]}
                onPress={() => set('origemId', o.id)}
              >
                <Text style={[styles.opcaoTexto, values.origemId === o.id && styles.opcaoTextoAtivo]}>
                  {o.nome}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      )}

      {/* "Descrição" na tela, como no gasto (simetria entre receitas e
          despesas); na API e no banco o campo continua `observacao`. */}
      <Text style={styles.label}>Descrição</Text>
      <TextInput
        style={styles.input}
        value={values.observacao}
        onChangeText={(v) => set('observacao', v)}
        placeholder="Opcional"
      />

      <Text style={styles.label}>Moeda</Text>
      <View style={styles.opcoesContainer}>
        {opcoesDeMoeda(moedaDaCasa).map((m) => {
          const ativa = values.moedaOriginal === m.codigo;
          return (
            <Pressable key={m.simbolo} style={[styles.opcao, ativa && styles.opcaoAtiva]} onPress={() => escolherMoeda(m.codigo)}>
              <Text style={[styles.opcaoTexto, ativa && styles.opcaoTextoAtivo]}>{m.simbolo}</Text>
            </Pressable>
          );
        })}
      </View>

      {values.moedaOriginal ? (
        <>
          <Text style={styles.label}>Valor recebido em {simboloDaMoeda(values.moedaOriginal)}</Text>
          <CurrencyInput
            moeda={values.moedaOriginal}
            value={values.valorOriginal}
            onChange={(v) => onChange(aplicarSugestaoEm({ ...values, valorOriginal: v }, 'valorLiquido', cotacao, moedaDaCasa))}
          />

          <Text style={styles.label}>Quanto entrou em {nomeDaMoeda(moedaDaCasa)}?</Text>
          <CurrencyInput
            moeda={moedaDaCasa}
            value={values.valorLiquido}
            onChange={(v) => onChange(confirmarManual({ ...values, valorLiquido: v }))}
          />
          {values.conversao === 'confirmada' ? (
            <View style={styles.linhaHint}>
              <Text style={styles.hint}>Confirmado (valor do extrato ou digitado por você).</Text>
              {cotacao?.cotacao != null && (
                <Pressable onPress={() => onChange(aplicarSugestaoEm({ ...values, conversao: 'estimada' }, 'valorLiquido', cotacao, moedaDaCasa))}>
                  <Text style={styles.link}>Usar a sugestão</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <Text style={styles.hint}>
              {textoFonteCotacao(cotacao, formatDate, moedaDaCasa)} Fica como estimado até você digitar o valor que entrou ou a importação
              do extrato confirmar.
            </Text>
          )}
        </>
      ) : (
        <>
          <Text style={styles.label}>Valor líquido (o que entrou na conta)</Text>
          <CurrencyInput moeda={moedaDaCasa} value={values.valorLiquido} onChange={(v) => alterarLiquidoOuDescontos(v, values.descontos)} />

          <Pressable onPress={alternarDescontos} accessibilityRole="button">
            <Text style={styles.link}>{comDescontos ? 'Sem descontos' : 'Teve descontos? (INSS, IR, taxa…)'}</Text>
          </Pressable>
          {comDescontos && (
            <>
              <Text style={styles.label}>Descontos</Text>
              <CurrencyInput moeda={moedaDaCasa} value={values.descontos} onChange={(v) => alterarLiquidoOuDescontos(values.valorLiquido, v)} />
              {values.valorBruto != null && (
                <Text style={styles.bruto}>Valor bruto: {formatCurrency(values.valorBruto, moedaDaCasa)}</Text>
              )}
            </>
          )}
        </>
      )}

      <Text style={styles.label}>Conta de destino</Text>
      <View style={styles.opcoesContainer}>
        {vinculadaAFixa && (
          <Pressable
            style={[styles.opcao, values.contaDestino === 'herdar' && styles.opcaoAtiva]}
            onPress={() => set('contaDestino', 'herdar')}
          >
            <Text style={[styles.opcaoTexto, values.contaDestino === 'herdar' && styles.opcaoTextoAtivo]}>
              Padrão do contrato
            </Text>
          </Pressable>
        )}
        <Pressable
          style={[styles.opcao, values.contaDestino === null && styles.opcaoAtiva]}
          onPress={() => set('contaDestino', null)}
        >
          <Text style={[styles.opcaoTexto, values.contaDestino === null && styles.opcaoTextoAtivo]}>
            Nenhuma
          </Text>
        </Pressable>
        {contasDaMoeda(contas.filter((c) => c.tipo !== 'credito' && c.ativo), moedaDaCasa)
          .map((c) => (
            <Pressable
              key={c.id}
              style={[styles.opcao, values.contaDestino === c.id && styles.opcaoAtiva]}
              onPress={() => set('contaDestino', c.id)}
            >
              <Text style={[styles.opcaoTexto, values.contaDestino === c.id && styles.opcaoTextoAtivo]}>
                {c.nome}
              </Text>
            </Pressable>
          ))}
      </View>

      {/* valores curtos: lado a lado também no celular, como na despesa */}
      <View style={styles.ladoALado}>
        <View style={[styles.coluna, styles.metade]}>
          <Text style={styles.label}>Data</Text>
          <DatePickerField
            valor={values.data}
            // a competência default acompanha a data do evento (não "hoje");
            // continua editável no seletor ao lado
            onSelecionar={(v) => onChange({ ...values, data: v, competencia: competenciaDaData(v) })}
          />
        </View>
        <View style={[styles.coluna, styles.metade]}>
          <Text style={styles.label}>Competência</Text>
          <Pressable style={[styles.input, styles.campoAoLado]} onPress={() => setSeletorCompetenciaVisivel(true)}>
            <Text style={styles.valorCampo}>{values.competencia}</Text>
          </Pressable>
        </View>
      </View>

      <MonthPicker
        visivel={seletorCompetenciaVisivel}
        valor={values.competencia}
        onSelecionar={(c) => set('competencia', c)}
        onFechar={() => setSeletorCompetenciaVisivel(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form:            { gap: 6 },
  label:           { fontSize: 14, color: '#555', marginTop: 10 },
  input:           { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, fontSize: 16 },
  hint:            { fontSize: 13, color: '#777', marginTop: 4, flexShrink: 1 },
  linhaHint:       { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  link:            { fontSize: 13, color: '#1565c0', fontWeight: '600', marginTop: 4 },
  bruto:           { fontSize: 15, fontWeight: '600', marginTop: 6 },
  ladoALado:       { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  coluna:          { gap: 6 },
  metade:          { flex: 1 },
  valorCampo:      { fontSize: 16 },
  // mesma altura do campo de data ao lado (tokens: alturaCampo)
  campoAoLado:     { height: alturaCampo, justifyContent: 'center', paddingVertical: 0 },

  opcoesContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opcao:           { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14 },
  opcaoAtiva:      { borderColor: '#1565c0', backgroundColor: '#e3f2fd' },
  opcaoTexto:      { fontSize: 14, color: '#555' },
  opcaoTextoAtivo: { color: '#1565c0', fontWeight: '600' },
});
