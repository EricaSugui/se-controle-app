import { alturaCampo } from '@/src/theme/tokens';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MonthPicker } from '@/src/components/ui/MonthPicker';
import { DatePickerField } from '@/src/components/ui/DatePickerField';
import { CurrencyInput } from '@/src/components/ui/CurrencyInput';
import { useMoedaDaCasa } from '@/src/context/MoedasContext';
import { CategoriaSelector } from '@/src/components/ui/CategoriaSelector';
import { CartaoContaSelector } from '@/src/components/ui/CartaoContaSelector';
import { FormaPagamentoSelector } from '@/src/components/ui/FormaPagamentoSelector';
import { ContextualHelp } from '@/src/components/ui/ContextualHelp';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { competenciaDaData } from '@/src/utils/competencia';
import { soEspacoPessoal } from '@/src/utils/casas';
import { carteirasDaDespesa, contaAoTrocarForma, contasDaForma, contasDoSeletor, ehCarteira, formaAceitaConta, formaDaConta, ficaNegativa, hojeLocal, rotuloDaContaDaForma } from '@/src/utils/carteira';
import {
  aplicarSugestao,
  confirmarManual,
  contasDaMoeda,
  moedaDaConta,
  nomeDaMoeda,
  opcoesDeMoeda,
  SEM_MOEDA,
  simboloDaMoeda,
  textoFonteCotacao,
  type CamposMoeda,
} from '@/src/utils/moeda';
import { useCotacaoSugerida } from '@/src/hooks/useCotacaoSugerida';
import { useBreakpoint } from '@/src/hooks/useBreakpoint';
import type { CartaoConta, CasaDashboard, Categoria, EixoAcerto, FormaPagamento, MembroCasa, MoedaEstrangeira } from '@/src/types';
import { SeletorDeCasa } from '@/src/components/ui/SeletorDeCasa';
import { SeletorDePessoa } from '@/src/components/ui/SeletorDePessoa';
import { QuemPagaDaDespesa } from '@/src/components/domain/QuemPagaDaDespesa';
import { PADRAO_DA_CASA, type QuemPaga } from '@/src/utils/quemPaga';

// Campos de moeda (P2b): moeda e valor original, estado e fonte da conversão.
export type CompraFormValues = CamposMoeda & {
  casaId: number | null;
  pessoaId: number | null;
  categoriaId: number | null;
  descricao: string;
  cartaoContaId: number | null;
  formaPagamentoId: number | null;
  data: string;
  competencia: string;
  totalParcelas: string;
  valorParcela: number | null;
  acertoEixo: EixoAcerto | null; // null = padrão da casa
  quemPaga: QuemPaga;
};

const OPCOES_ACERTO_EIXO: { valor: EixoAcerto | null; label: string }[] = [
  { valor: null, label: 'Padrão da casa' },
  { valor: 'competencia', label: 'Mês da despesa' },
  { valor: 'caixa', label: 'Por parcela' },
];

type Props = {
  values: CompraFormValues;
  onChange: (values: CompraFormValues) => void;
  casas: CasaDashboard[];
  membros: MembroCasa[];
  categorias: Categoria[];
  cartoes: CartaoConta[];
  formas: FormaPagamento[];
  // despesa ainda não salva: avisa se ela vai deixar a carteira negativa
  nova?: boolean;
  // edição de despesa em dinheiro lançada antes da carteira: ela continua fora
  semCarteiraAntes?: boolean;
  // compra paga por mais de um meio: esconde moeda, valor, parcelas, conta e forma
  semMeio?: boolean;
  /** Logo depois do pagamento (ou no lugar dele, com semMeio): os meios e o "pagar com mais de um meio". */
  aposPagamento?: ReactNode;
};

export function CompraForm({ values, onChange, casas, membros, categorias, cartoes, formas, semCarteiraAntes = false, nova = false, semMeio = false, aposPagamento }: Props) {
  const [seletorCompetenciaVisivel, setSeletorCompetenciaVisivel] = useState(false);
  // tela larga: forma e conta lado a lado; no celular, uma embaixo da outra (os nomes não caberiam)
  const { amplo } = useBreakpoint();
  // à vista ou parcelado: estado da tela, para o campo não sumir enquanto a pessoa digita "12"
  const [parcelado, setParcelado] = useState(Number(values.totalParcelas) > 1);
  useEffect(() => {
    // a importação ou a edição podem trazer a compra já parcelada
    if (Number(values.totalParcelas) > 1) setParcelado(true);
  }, [values.totalParcelas]);

  function escolherParcelado(sim: boolean) {
    if (sim === parcelado) return;
    setParcelado(sim);
    set('totalParcelas', sim ? '2' : '1');
  }

  function set<K extends keyof CompraFormValues>(key: K, value: CompraFormValues[K]) {
    onChange({ ...values, [key]: value });
  }

  const totalParcelasNum = Number(values.totalParcelas);
  const totalCompra =
    values.valorParcela != null && totalParcelasNum >= 1
      ? values.valorParcela * totalParcelasNum
      : null;

  // Outra moeda (P2b): a cotação chega depois de escolher a moeda; ela só
  // preenche o valor em reais se ele ainda está vazio (abrir uma compra
  // estimada já salva não troca o valor guardado).
  const moedaDaCasa = useMoedaDaCasa(values.casaId);
  const { cotacao } = useCotacaoSugerida(values.casaId, values.moedaOriginal);
  useEffect(() => {
    if (!values.moedaOriginal || !cotacao || values.valorParcela != null) return;
    const novo = aplicarSugestao(values, cotacao, moedaDaCasa);
    if (novo.valorParcela !== values.valorParcela) onChange(novo);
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
    // trocar de moeda recomeça a conversão: estimada, e só à vista
    setParcelado(false);
    onChange({ ...values, moedaOriginal: codigo, conversao: 'estimada', conversaoFonte: null, totalParcelas: '1' });
  }

  // a conta tem de ser da moeda da casa: trocar de casa solta a conta de outra moeda
  const cartoesDaMoeda = contasDaMoeda(cartoes, moedaDaCasa);
  useEffect(() => {
    const atual = cartoes.find((c) => c.id === values.cartaoContaId);
    if (atual && moedaDaConta(atual) !== moedaDaCasa) onChange({ ...values, cartaoContaId: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moedaDaCasa, cartoes]);

  const cartaoSelecionado = cartoes.find((c) => c.id === values.cartaoContaId);
  const formaSelecionada = formas.find((f) => f.id === values.formaPagamentoId);
  const casaSelecionada = casas.find((casa) => casa.id === values.casaId);
  const noEspacoPessoal = casaSelecionada?.pessoal === true;

  // No espaço pessoal, ou numa casa com uma só pessoa, quem gastou é sempre ela: preenche
  // sozinho, já que o campo "Quem gastou" não aparece.
  const semEscolhaDePessoa = noEspacoPessoal || membros.length === 1;
  useEffect(() => {
    if (semEscolhaDePessoa && membros.length === 1 && values.pessoaId !== membros[0].pessoa_id) {
      onChange({ ...values, pessoaId: membros[0].pessoa_id });
    }
  }, [semEscolhaDePessoa, membros, values, onChange]);

  // dinheiro vivo: de qual carteira sai
  const emDinheiro = formaSelecionada?.usa_carteira === true && (values.cartaoContaId === null || ehCarteira(cartaoSelecionado));
  const { minha, deOutros } = carteirasDaDespesa(cartoesDaMoeda, membros.map((m) => m.pessoa_id));
  const minhaEscolhida = values.cartaoContaId === null || values.cartaoContaId === minha?.id;
  const carteiraEscolhida = minhaEscolhida ? minha : deOutros.find((c) => c.id === values.cartaoContaId);
  const foraDaCarteira = semCarteiraAntes && values.cartaoContaId === null;
  const opcoesDeDono = [
    { chave: 'minha', rotulo: 'Meu', ativa: minhaEscolhida && !foraDaCarteira, contaId: minha?.id ?? null },
    ...deOutros.map((c) => ({
      chave: String(c.id),
      rotulo: membros.find((m) => m.pessoa_id === c.titular_id)?.nome ?? c.nome,
      ativa: values.cartaoContaId === c.id,
      contaId: c.id,
    })),
  ];

  // a forma vem antes da conta e diz que contas aparecem
  const rotuloDaConta = rotuloDaContaDaForma(formaSelecionada);
  const contasDaLista = contasDaForma(formaSelecionada, contasDoSeletor(cartoesDaMoeda));
  // despesa antiga com conta que não combina com a forma: a conta continua visível
  if (cartaoSelecionado && !ehCarteira(cartaoSelecionado) && !contasDaLista.includes(cartaoSelecionado)) contasDaLista.push(cartaoSelecionado);

  // parcelado: só a primeira parcela sai na data da compra
  const saldoDepois = nova ? ficaNegativa(carteiraEscolhida, values.valorParcela, values.data, hojeLocal()) : null;

  function selecionarForma(id: number | null) {
    const forma = formas.find((f) => f.id === id);
    onChange({ ...values, formaPagamentoId: id, cartaoContaId: contaAoTrocarForma(values.cartaoContaId, forma, contasDoSeletor(cartoesDaMoeda)) });
  }

  function selecionarCartaoConta(id: number | null) {
    const cartao = cartoes.find((c) => c.id === id);
    // a forma vem antes: só muda se não combinar com a conta escolhida
    const formaCorrespondente = formaAceitaConta(formaSelecionada, cartao) ? null : formaDaConta(cartao, formas);

    onChange({
      ...values,
      cartaoContaId: id,
      ...(formaCorrespondente == null ? {} : { formaPagamentoId: formaCorrespondente.id }),
    });
  }

  return (
    <View style={styles.form}>
      {/* "Lançar em", e não "Casa": o espaço pessoal aparece como "Pessoal"
          e não deve ser lido como uma casa. */}
      {/* Quem só tem o espaço pessoal não vê a escolha (já vem selecionado). */}
      {!soEspacoPessoal(casas) && (
        <>
          <Text style={styles.label}>Lançar em</Text>
          <SeletorDeCasa casas={casas} valor={values.casaId} titulo="Lançar em" onChange={(id) => onChange({ ...values, casaId: id, pessoaId: null, quemPaga: PADRAO_DA_CASA, cartaoContaId: ehCarteira(cartaoSelecionado) ? null : values.cartaoContaId })} />
        </>
      )}

      {/* No espaço pessoal não se pergunta quem gastou: é a própria pessoa. */}
      {values.casaId != null && !semEscolhaDePessoa && membros.length > 0 && (
        <>
          <Text style={styles.label}>Quem gastou</Text>
          <SeletorDePessoa pessoas={membros.map((m) => ({ id: m.pessoa_id, nome: m.nome }))} valor={values.pessoaId} titulo="Quem gastou" onChange={(id) => set('pessoaId', id)} />
        </>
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

      {/* Descrição junto do valor: é o que identifica o gasto na lista. */}
      <Text style={styles.label}>Descrição</Text>
      <TextInput
        style={styles.input}
        value={values.descricao}
        onChangeText={(v) => set('descricao', v)}
        placeholder="Opcional"
      />

      {/* Pago por mais de um meio: moeda, valor, parcelas e conta ficam no bloco dos meios */}
      {!semMeio && (
        <>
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
            <Text style={styles.label}>Valor em {simboloDaMoeda(values.moedaOriginal)}</Text>
            <CurrencyInput
              moeda={values.moedaOriginal}
              value={values.valorOriginal}
              onChange={(v) => onChange(aplicarSugestao({ ...values, valorOriginal: v }, cotacao, moedaDaCasa))}
            />

            <Text style={styles.label}>Quanto isso deu em {nomeDaMoeda(moedaDaCasa)}?</Text>
            <CurrencyInput moeda={moedaDaCasa} value={values.valorParcela} onChange={(v) => onChange(confirmarManual({ ...values, valorParcela: v }))} />
            {values.conversao === 'confirmada' ? (
              <View style={styles.linhaHint}>
                <Text style={styles.hint}>Confirmado (valor da fatura, do extrato ou digitado por você).</Text>
                {cotacao?.cotacao != null && (
                  <Pressable onPress={() => onChange(aplicarSugestao({ ...values, conversao: 'estimada' }, cotacao, moedaDaCasa))}>
                    <Text style={styles.link}>Usar a sugestão</Text>
                  </Pressable>
                )}
              </View>
            ) : (
              <Text style={styles.hint}>
                {textoFonteCotacao(cotacao, formatDate, moedaDaCasa)} Fica como estimado até você digitar o valor da fatura ou a importação
                confirmar.
              </Text>
            )}
            <Text style={styles.hint}>Em outra moeda, por enquanto só à vista.</Text>
          </>
        ) : (
          <>
            <View style={[styles.opcoesContainer, styles.pagamento]}>
              {[false, true].map((sim) => (
                <Pressable key={String(sim)} style={[styles.opcao, parcelado === sim && styles.opcaoAtiva]} onPress={() => escolherParcelado(sim)}>
                  <Text style={[styles.opcaoTexto, parcelado === sim && styles.opcaoTextoAtivo]}>{sim ? 'Parcelado' : 'À vista'}</Text>
                </Pressable>
              ))}
            </View>

            {parcelado ? (
              <View style={styles.linhaParcelas}>
                <View style={styles.colunaParcelas}>
                  <Text style={styles.label}>Parcelas</Text>
                  <TextInput
                    style={[styles.input, styles.inputParcelas]}
                    value={values.totalParcelas}
                    onChangeText={(v) => set('totalParcelas', v.replace(/\D/g, ''))}
                    placeholder="2"
                    keyboardType="number-pad"
                    maxLength={3}
                    accessibilityLabel="Quantidade de parcelas"
                  />
                </View>
                <View style={styles.colunaValor}>
                  <Text style={styles.label}>Valor de cada parcela</Text>
                  <CurrencyInput moeda={moedaDaCasa} value={values.valorParcela} onChange={(v) => set('valorParcela', v)} />
                </View>
              </View>
            ) : (
              <>
                <Text style={styles.label}>Valor</Text>
                <CurrencyInput moeda={moedaDaCasa} value={values.valorParcela} onChange={(v) => set('valorParcela', v)} />
              </>
            )}
            {parcelado && totalParcelasNum < 2 && (
              <Text style={styles.aviso}>Informe 2 parcelas ou mais (com 1, escolha À vista).</Text>
            )}
            {parcelado && totalCompra !== null && totalParcelasNum > 1 && (
              <Text style={styles.hint}>Total da compra: {formatCurrency(totalCompra, moedaDaCasa)}</Text>
            )}
          </>
        )}

        <View style={amplo && styles.ladoALado}>
        {formas.length > 0 && (
          <View style={[styles.coluna, amplo && styles.metade]}>
            <Text style={styles.label}>Forma de pagamento</Text>
            <FormaPagamentoSelector
              formas={formas}
              formaSelecionadaId={values.formaPagamentoId}
              onSelect={selecionarForma}
            />
          </View>
        )}

        {/* em dinheiro, a conta é a carteira: "dinheiro de quem?" logo abaixo */}
        {cartoes.length > 0 && !formaSelecionada?.usa_carteira && (
          <View style={[styles.coluna, amplo && styles.metade]}>
            <Text style={styles.label}>{rotuloDaConta}</Text>
            <CartaoContaSelector
              contas={contasDaLista}
              moeda={moedaDaCasa}
              contaSelecionadaId={values.cartaoContaId}
              onSelect={selecionarCartaoConta}
            />
            {ehCarteira(cartaoSelecionado) && <Text style={styles.hint}>Pago em dinheiro: sai da sua carteira.</Text>}
            {cartaoSelecionado?.tipo === 'credito' && (
              <Text style={styles.hint}>As parcelas serão atribuídas às faturas do cartão.</Text>
            )}
            {formaSelecionada?.exige_conta && values.cartaoContaId === null && (
              <Text style={styles.hint}>
                A forma "{formaSelecionada.nome}" exige um cartão/conta.
              </Text>
            )}
          </View>
        )}
        </View>

        {emDinheiro && (
          <>
            {deOutros.length > 0 && (
              <>
                <Text style={styles.label}>Dinheiro de quem?</Text>
                <View style={styles.opcoesContainer}>
                  {opcoesDeDono.map((o) => (
                    <Pressable key={o.chave} style={[styles.opcao, o.ativa && styles.opcaoAtiva]} onPress={() => set('cartaoContaId', o.contaId)}>
                      <Text style={[styles.opcaoTexto, o.ativa && styles.opcaoTextoAtivo]}>{o.rotulo}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
            <Text style={styles.hint}>
              {foraDaCarteira
                ? 'Lançada antes da carteira: continua fora dela.'
                : carteiraEscolhida
                  ? `Sai da carteira${carteiraEscolhida.saldo_atual == null ? '.' : `. Saldo hoje: ${formatCurrency(carteiraEscolhida.saldo_atual, moedaDaCasa)}.`}`
                  : minhaEscolhida
                    ? 'Sai da sua carteira.'
                    : 'Sai da carteira de outra pessoa.'}
            </Text>
            {saldoDepois !== null && (
              <Text style={styles.aviso}>Com este gasto a carteira fica com {formatCurrency(saldoDepois, moedaDaCasa)}.</Text>
            )}
          </>
        )}

        </>
      )}

      {aposPagamento}

      {/* valores curtos: lado a lado também no celular */}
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
      <ContextualHelp
        titulo="O que é competência?"
        texto="É o mês ao qual a compra pertence. O pagamento pode acontecer em outro mês."
      />

      {casaSelecionada?.usa_custeio !== false && (
        <>
          {!noEspacoPessoal && membros.length > 1 && (
            <QuemPagaDaDespesa valor={values.quemPaga} onChange={(v) => set('quemPaga', v)} membros={membros} />
          )}

          <Text style={styles.label}>Quando entra no acerto</Text>
          <View style={styles.opcoesContainer}>
            {OPCOES_ACERTO_EIXO.map((o) => (
              <Pressable
                key={String(o.valor)}
                style={[styles.opcao, values.acertoEixo === o.valor && styles.opcaoAtiva]}
                onPress={() => set('acertoEixo', o.valor)}
              >
                <Text style={[styles.opcaoTexto, values.acertoEixo === o.valor && styles.opcaoTextoAtivo]}>
                  {o.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.hint}>
            Quando a compra entra no acerto entre as pessoas da casa: valor cheio no mês da compra
            ou parcela a parcela.
          </Text>
          <ContextualHelp
            titulo="O que é o acerto?"
            texto="Ele compara quanto cada pessoa deveria pagar com quanto realmente desembolsou."
          />
        </>
      )}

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
  hint:            { fontSize: 13, color: '#777', marginTop: 4 },
  aviso:           { fontSize: 13, color: '#e65100', marginTop: 4, fontWeight: '600' },
  linhaHint:       { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  link:            { fontSize: 13, color: '#1565c0', marginTop: 4 },

  opcoesContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ladoALado:       { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  coluna:          { gap: 6 },
  metade:          { flex: 1 },
  valorCampo:      { fontSize: 16 },
  // mesma altura do campo de data ao lado (tokens: alturaCampo)
  campoAoLado:     { height: alturaCampo, justifyContent: 'center', paddingVertical: 0 },
  pagamento:       { marginTop: 10 },
  linhaParcelas:   { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  colunaParcelas:  { width: 84, gap: 6 },
  inputParcelas:   { textAlign: 'center' },
  colunaValor:     { flex: 1, gap: 6 },
  opcao:           { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14 },
  opcaoAtiva:      { borderColor: '#1565c0', backgroundColor: '#e3f2fd' },
  opcaoTexto:      { fontSize: 14, color: '#555' },
  opcaoTextoAtivo: { color: '#1565c0', fontWeight: '600' },
});
