import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DatePickerField } from '@/src/components/ui/DatePickerField';
import { CurrencyInput } from '@/src/components/ui/CurrencyInput';
import { CategoriaSelector } from '@/src/components/ui/CategoriaSelector';
import { CartaoContaSelector } from '@/src/components/ui/CartaoContaSelector';
import type {
  CartaoConta,
  CasaDashboard,
  Categoria,
  DespesaFixa,
  DespesaFixaInput,
  MoedaEstrangeira,
  PeriodicidadeDespesaFixa,
  TipoValorDespesaFixa,
} from '@/src/types';
import { ROTULO_PESSOAL, nomeCasa, soEspacoPessoal } from '@/src/utils/casas';
import { formatDate } from '@/src/utils/formatters';
import { contasDaMoeda, converter, moedaDaConta, nomeDaMoeda, opcoesDeMoeda, simboloDaMoeda, textoFonteCotacao } from '@/src/utils/moeda';
import { useMoedaDaCasa } from '@/src/context/MoedasContext';
import { useCotacaoSugerida } from '@/src/hooks/useCotacaoSugerida';
import { SeletorDeCasa } from '@/src/components/ui/SeletorDeCasa';

export type DespesaFixaFormValues = {
  escopo: 'casa' | 'pessoal';
  casaId: number | null; // usado quando escopo === 'casa'
  categoriaId: number | null;
  descricao: string;
  tipoValor: TipoValorDespesaFixa;
  valorReferencia: number | null;
  periodicidade: PeriodicidadeDespesaFixa;
  diaEsperado: string;
  vigenteDesde: string;
  vigenteAte: string; // '' = sem data de fim
  cartaoContaPadraoId: number | null;
  // P2b: contrato em outra moeda (ex.: assinatura em dólar). O valor de
  // referência em reais continua obrigatório; a projeção usa o original ×
  // a última cotação confirmada, quando houver.
  moedaOriginal: MoedaEstrangeira | null;
  valorOriginalReferencia: number | null;
};

type Props = {
  values: DespesaFixaFormValues;
  onChange: (values: DespesaFixaFormValues) => void;
  casas: CasaDashboard[];
  categorias: Categoria[];
  cartoesContas: CartaoConta[]; // candidatos a meio de pagamento padrão (qualquer tipo)
  // editar/reajuste: escopo é imutável no backend — exibe texto fixo no lugar dos chips
  escopoBloqueado?: boolean;
};

export function despesaFixaParaInput(
  v: DespesaFixaFormValues,
  userId: number,
  anteriorId?: number
): DespesaFixaInput {
  return {
    // Toda escolha de "Pertence a" é uma casa, inclusive "Pessoal" (o espaço
    // pessoal). Só a recorrência pessoal antiga, sem casa, vai por pessoa_id.
    casa_id: v.casaId ?? null,
    pessoa_id: v.casaId == null ? userId : null,
    categoria_id: v.categoriaId!,
    descricao: v.descricao.trim(),
    tipo_valor: v.tipoValor,
    valor_referencia: v.valorReferencia!,
    periodicidade: v.periodicidade,
    dia_esperado: Number(v.diaEsperado),
    vigente_desde: v.vigenteDesde,
    vigente_ate: v.vigenteAte || null,
    cartao_conta_padrao_id: v.cartaoContaPadraoId,
    // null limpa: o formulário sempre carrega o que está salvo
    moeda_original: v.moedaOriginal,
    valor_original_referencia: v.moedaOriginal ? v.valorOriginalReferencia : null,
    ...(anteriorId != null ? { despesa_fixa_anterior_id: anteriorId } : {}),
  };
}

export function despesaFixaParaFormValues(d: DespesaFixa): DespesaFixaFormValues {
  return {
    escopo: d.casa_id != null ? 'casa' : 'pessoal',
    casaId: d.casa_id,
    categoriaId: d.categoria_id,
    descricao: d.descricao,
    tipoValor: d.tipo_valor,
    valorReferencia: d.valor_referencia,
    periodicidade: d.periodicidade,
    diaEsperado: String(d.dia_esperado),
    vigenteDesde: d.vigente_desde.slice(0, 10),
    vigenteAte: d.vigente_ate ? d.vigente_ate.slice(0, 10) : '',
    cartaoContaPadraoId: d.cartao_conta_padrao_id ?? null,
    moedaOriginal: d.moeda_original ?? null,
    valorOriginalReferencia: d.valor_original_referencia != null ? Number(d.valor_original_referencia) : null,
  };
}

/** Contrato em outra moeda sem o valor original não pode ser salvo. */
export const moedaDaFixaCompleta = (v: Pick<DespesaFixaFormValues, 'moedaOriginal' | 'valorOriginalReferencia'>) =>
  v.moedaOriginal == null || v.valorOriginalReferencia != null;

const TIPOS_VALOR: { valor: TipoValorDespesaFixa; label: string }[] = [
  { valor: 'fixo', label: 'Fixo' },
  { valor: 'variavel_estimado', label: 'Variável (estimado)' },
];

const PERIODICIDADES: { valor: PeriodicidadeDespesaFixa; label: string }[] = [
  { valor: 'mensal', label: 'Mensal' },
  { valor: 'anual', label: 'Anual' },
];

export function DespesaFixaForm({ values, onChange, casas, categorias, cartoesContas, escopoBloqueado = false }: Props) {
  function set<K extends keyof DespesaFixaFormValues>(key: K, value: DespesaFixaFormValues[K]) {
    onChange({ ...values, [key]: value });
  }

  const moedaDaCasa = useMoedaDaCasa(values.casaId);
  const { cotacao } = useCotacaoSugerida(values.casaId, values.moedaOriginal);

// trocou de casa e a moeda do lançamento ficou igual à da casa: volta a ser lançamento na moeda da casa
  useEffect(() => {
    if (values.moedaOriginal && values.moedaOriginal === moedaDaCasa) onChange({ ...values, moedaOriginal: null, valorOriginalReferencia: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moedaDaCasa]);

  function escolherMoeda(codigo: MoedaEstrangeira | null) {
    if (codigo === values.moedaOriginal) return;
    onChange({ ...values, moedaOriginal: codigo, valorOriginalReferencia: codigo ? values.valorOriginalReferencia : null });
  }

  const casaAtual = casas.find((c) => c.id === values.casaId);
  const meiosPagamento = contasDaMoeda(cartoesContas.filter((c) => c.ativo), moedaDaCasa);
  useEffect(() => {
    const atual = cartoesContas.find((c) => c.id === values.cartaoContaPadraoId);
    if (atual && moedaDaConta(atual) !== moedaDaCasa) onChange({ ...values, cartaoContaPadraoId: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moedaDaCasa, cartoesContas]);

  return (
    <View style={styles.form}>
      {/* Uma escolha só, como nos lançamentos: "Pessoal" (o espaço pessoal)
          ou uma das casas. A recorrência pessoal antiga, sem casa, aparece
          como "Pessoal". */}
      {/* Quem só tem o espaço pessoal não vê a escolha (já vem selecionado). */}
      {!soEspacoPessoal(casas) && <Text style={styles.label}>Pertence a</Text>}
      {soEspacoPessoal(casas) ? null : escopoBloqueado ? (
        <Text style={styles.escopoFixo}>
          {values.casaId == null ? ROTULO_PESSOAL : casaAtual ? nomeCasa(casaAtual) : 'Casa'}
        </Text>
      ) : (
        <SeletorDeCasa
          casas={casas}
          valor={values.casaId}
          titulo="Pertence a"
          onChange={(id) => onChange({ ...values, escopo: casas.find((c) => c.id === id)?.pessoal ? 'pessoal' : 'casa', casaId: id })}
        />
      )}

      {categorias.length > 0 && (
        <>
          <Text style={styles.label}>Categoria</Text>
          <CategoriaSelector
            categorias={categorias}
            categoriaSelecionadaId={values.categoriaId}
            onSelect={(id) => set('categoriaId', id)}
          />
        </>
      )}

      <Text style={styles.label}>Descrição</Text>
      <TextInput
        style={styles.input}
        value={values.descricao}
        onChangeText={(v) => set('descricao', v)}
        placeholder="Ex: Aluguel - apto Campinas"
      />

      <Text style={styles.label}>Tipo de valor</Text>
      <View style={styles.opcoesContainer}>
        {TIPOS_VALOR.map((t) => (
          <Pressable
            key={t.valor}
            style={[styles.opcao, values.tipoValor === t.valor && styles.opcaoAtiva]}
            onPress={() => set('tipoValor', t.valor)}
          >
            <Text style={[styles.opcaoTexto, values.tipoValor === t.valor && styles.opcaoTextoAtivo]}>
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>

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

      {values.moedaOriginal && (
        <>
          <Text style={styles.label}>Valor de referência em {simboloDaMoeda(values.moedaOriginal)}</Text>
          <CurrencyInput
            moeda={values.moedaOriginal}
            value={values.valorOriginalReferencia}
            onChange={(v) =>
              onChange({
                ...values,
                valorOriginalReferencia: v,
                // com cotação, o valor em reais acompanha; dá para corrigir abaixo
                valorReferencia: v != null && cotacao?.cotacao ? converter(v, cotacao.cotacao, moedaDaCasa) : values.valorReferencia,
              })
            }
          />
        </>
      )}

      <Text style={styles.label}>{values.moedaOriginal ? `Valor de referência em ${nomeDaMoeda(moedaDaCasa)}` : 'Valor de referência'}</Text>
      <CurrencyInput moeda={moedaDaCasa} value={values.valorReferencia} onChange={(v) => set('valorReferencia', v)} />
      {values.moedaOriginal && (
        <Text style={styles.hint}>
          {cotacao?.cotacao ? `${textoFonteCotacao(cotacao, formatDate, moedaDaCasa)} ` : ''}
          Na projeção de saldo, vale o valor em {simboloDaMoeda(values.moedaOriginal)} pela última cotação confirmada
          das suas compras nessa moeda; sem ela, vale o valor em {nomeDaMoeda(moedaDaCasa)}.
        </Text>
      )}

      <Text style={styles.label}>Periodicidade</Text>
      <View style={styles.opcoesContainer}>
        {PERIODICIDADES.map((p) => (
          <Pressable
            key={p.valor}
            style={[styles.opcao, values.periodicidade === p.valor && styles.opcaoAtiva]}
            onPress={() => set('periodicidade', p.valor)}
          >
            <Text style={[styles.opcaoTexto, values.periodicidade === p.valor && styles.opcaoTextoAtivo]}>
              {p.label}
            </Text>
          </Pressable>
        ))}
      </View>
      {values.periodicidade === 'anual' && (
        <Text style={styles.hint}>Anual: o pagamento é esperado no mês de início da vigência.</Text>
      )}

      <Text style={styles.label}>Dia esperado (1 a 31)</Text>
      <TextInput
        style={styles.input}
        value={values.diaEsperado}
        onChangeText={(v) => set('diaEsperado', v)}
        placeholder="Ex: 5"
        keyboardType="number-pad"
      />

      <Text style={styles.label}>Vigente desde</Text>
      <DatePickerField valor={values.vigenteDesde} onSelecionar={(v) => set('vigenteDesde', v)} />

      <Text style={styles.label}>Vigente até (opcional)</Text>
      <View style={styles.vigenteAteRow}>
        <View style={{ flex: 1 }}>
          <DatePickerField
            valor={values.vigenteAte}
            onSelecionar={(v) => set('vigenteAte', v)}
            placeholder="Sem data de fim"
          />
        </View>
        {values.vigenteAte !== '' && (
          <Pressable onPress={() => set('vigenteAte', '')}>
            <Text style={styles.remover}>Remover</Text>
          </Pressable>
        )}
      </View>

      <Text style={styles.label}>Meio de pagamento padrão (opcional)</Text>
      <CartaoContaSelector
        contas={meiosPagamento}
        moeda={moedaDaCasa}
        contaSelecionadaId={values.cartaoContaPadraoId}
        onSelect={(id) => set('cartaoContaPadraoId', id)}
      />
      <Text style={styles.hint}>
        Herdado pelos pagamentos e usado na projeção de saldo. Sem meio padrão, o contrato fica
        fora da projeção.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  form:            { gap: 6 },
  label:           { fontSize: 14, color: '#555', marginTop: 10 },
  input:           { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, fontSize: 16 },
  hint:            { fontSize: 13, color: '#777', marginTop: 4 },
  escopoFixo:      { fontSize: 15, fontWeight: '500' },

  vigenteAteRow:   { flexDirection: 'row', alignItems: 'center', gap: 12 },
  remover:         { color: '#c62828', fontSize: 14 },

  opcoesContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opcao:           { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14 },
  opcaoAtiva:      { borderColor: '#1565c0', backgroundColor: '#e3f2fd' },
  opcaoTexto:      { fontSize: 14, color: '#555' },
  opcaoTextoAtivo: { color: '#1565c0', fontWeight: '600' },
});
