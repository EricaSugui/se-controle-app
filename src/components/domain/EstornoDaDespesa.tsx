import { contasDaMoeda } from '@/src/utils/moeda';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { CartaoContaSelector } from '@/src/components/ui/CartaoContaSelector';
import { CurrencyInput } from '@/src/components/ui/CurrencyInput';
import { DatePickerField } from '@/src/components/ui/DatePickerField';
import { deleteCompra, registrarEstorno } from '@/src/services/api/compras';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { ChaveDeEnvio, mensagemDeErroAoSalvar } from '@/src/utils/chaveDeEnvio';
import { disponivelParaEstorno, erroNoValorDoEstorno, podeRegistrarEstorno } from '@/src/utils/estorno';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { cores, raio } from '@/src/theme/tokens';
import type { CartaoConta, Compra, EstornoDaCompra } from '@/src/types';

type Props = {
  compra: Compra;
  moeda: string;
  cartoes: CartaoConta[];
  /** Registrou ou excluiu um estorno: quem usa recarrega a despesa. */
  onMudou: () => void;
};

const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const abrir = (id: number) => router.push({ pathname: '/(app)/despesas/[id]', params: { id } });

// Estornos de uma despesa: a lista do que já voltou e o registro de um novo.
export function EstornoDaDespesa({ compra, moeda, cartoes, onMudou }: Props) {
  const estornos = compra.estornos ?? [];
  const total = Number(compra.valor_parcela) * compra.total_parcelas;
  const disponivel = disponivelParaEstorno(total, compra.estornado);

  const [aberto, setAberto] = useState(false);
  const [valor, setValor] = useState<number | null>(null);
  const [data, setData] = useState('');
  const [contaId, setContaId] = useState<number | null>(null);
  const [gravando, setGravando] = useState(false);
  // idempotência: a mesma chave em toda tentativa de registrar este estorno
  const chaveDeEnvio = useRef(new ChaveDeEnvio()).current;

  function comecar() {
    chaveDeEnvio.renovar();
    setValor(disponivel);
    setData(hoje());
    setContaId(compra.cartao_conta_id ?? null);
    setAberto(true);
  }

  const erro = erroNoValorDoEstorno(valor, disponivel, (v) => formatCurrency(v, moeda));

  async function registrar() {
    if (erro || !data) return;
    setGravando(true);
    try {
      const estorno = { valor: valor!, data, cartao_conta_id: contaId };
      await registrarEstorno(compra.id, estorno, chaveDeEnvio.obter(estorno));
      chaveDeEnvio.renovar();
      setAberto(false);
      onMudou();
    } catch (e: unknown) {
      notificar('Erro', mensagemDeErroAoSalvar(e));
    } finally {
      setGravando(false);
    }
  }

  function excluir(e: EstornoDaCompra) {
    confirmar(
      { titulo: 'Excluir estorno', mensagem: `Excluir o estorno de ${formatCurrency(e.valor, moeda)}?`, textoConfirmar: 'Excluir' },
      () => {
        deleteCompra(e.id)
          .then(onMudou)
          .catch((err: Error) => notificar('Erro', err.message));
      }
    );
  }

  if (estornos.length === 0 && !podeRegistrarEstorno(compra)) return null;

  return (
    <View style={styles.bloco}>
      <Text style={styles.secaoTitulo}>Estornos</Text>

      {estornos.map((e) => (
        <View key={e.id} style={styles.item}>
          <Text style={styles.itemTexto}>
            {`${formatCurrency(e.valor, moeda)} voltou em ${formatDate(e.data)}`}
            {e.cartao_conta_nome ? ` · ${e.cartao_conta_nome}` : ''}
          </Text>
          <View style={styles.acoes}>
            <Pressable onPress={() => abrir(e.id)}>
              <Text style={styles.link}>Abrir</Text>
            </Pressable>
            {compra.pode_editar && (
              <Pressable onPress={() => excluir(e)}>
                <Text style={styles.linkExcluir}>Excluir</Text>
              </Pressable>
            )}
          </View>
        </View>
      ))}

      {estornos.length > 0 && (
        <Text style={styles.ajuda}>
          {disponivel > 0
            ? `Esta despesa foi estornada em parte; ainda podem voltar ${formatCurrency(disponivel, moeda)}.`
            : 'Esta despesa foi estornada por inteiro.'}
        </Text>
      )}

      {podeRegistrarEstorno(compra) && !aberto && (
        <Pressable style={styles.botaoContorno} onPress={comecar}>
          <Text style={styles.botaoContornoTexto}>Registrar estorno</Text>
        </Pressable>
      )}

      {aberto && (
        <View style={styles.formulario}>
          <Text style={styles.rotulo}>Quanto voltou</Text>
          <CurrencyInput value={valor} onChange={setValor} moeda={moeda} />
          {valor != null && erro && <Text style={styles.erro}>{erro}</Text>}

          <Text style={styles.rotulo}>Quando</Text>
          <DatePickerField valor={data} onSelecionar={setData} />

          <Text style={styles.rotulo}>Onde o dinheiro voltou</Text>
          <CartaoContaSelector contas={contasDaMoeda(cartoes, moeda)} moeda={moeda} contaSelecionadaId={contaId} onSelect={setContaId} />

          <Text style={styles.ajuda}>
            O estorno entra como valor negativo no mês em que o dinheiro voltou, dividido como a despesa. A despesa
            original não muda. Alterações não salvas no formulário acima se perdem.
          </Text>

          <Pressable style={[styles.botao, (!!erro || !data || gravando) && styles.desabilitado]} onPress={registrar} disabled={!!erro || !data || gravando}>
            {gravando ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={styles.botaoTexto}>Registrar estorno</Text>}
          </Pressable>
          <Pressable onPress={() => setAberto(false)}>
            <Text style={styles.link}>Cancelar</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:              { gap: 8, marginTop: 16 },
  secaoTitulo:        { fontSize: 14, fontWeight: '600', color: cores.textoMedio, textTransform: 'uppercase', letterSpacing: 0.5 },
  item:               { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 10 },
  itemTexto:          { flex: 1, fontSize: 13, color: cores.textoForte },
  acoes:              { flexDirection: 'row', gap: 16 },
  link:               { color: cores.primaria, fontSize: 14 },
  linkExcluir:        { color: cores.negativo, fontSize: 14 },
  ajuda:              { fontSize: 13, color: cores.textoSuave },
  formulario:         { gap: 8, borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12 },
  rotulo:             { fontSize: 13, color: cores.textoMedio },
  erro:               { fontSize: 13, color: cores.negativo },
  botao:              { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center' },
  botaoTexto:         { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
  botaoContorno:      { borderWidth: 1, borderColor: cores.primaria, borderRadius: raio.md, padding: 12, alignItems: 'center' },
  botaoContornoTexto: { color: cores.primaria, fontWeight: '600', fontSize: 14 },
  desabilitado:       { opacity: 0.5 },
});
