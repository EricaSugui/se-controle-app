import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getCartoesContas, saldoNegativoDaCarteira } from '@/src/services/api/cartoesContas';
import { desfazerSaqueOuDeposito, getSaquesEDepositos, registrarSaqueOuDeposito } from '@/src/services/api/saques';
import { CurrencyInput } from '@/src/components/ui/CurrencyInput';
import { DatePickerField } from '@/src/components/ui/DatePickerField';
import { antesDoValorNaMao, AVISO_SALDO_NEGATIVO, contasParaSaque, hojeLocal, lancamentoDoSaque, rotuloDoSaque } from '@/src/utils/carteira';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { ChaveDeEnvio, mensagemDeErroAoSalvar } from '@/src/utils/chaveDeEnvio';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { moedaDaConta } from '@/src/utils/moeda';
import type { CartaoConta, SaqueOuDeposito as Registro, TipoDeSaque } from '@/src/types';

/** Dinheiro que vai do banco para a carteira, ou da carteira para o banco. */
export function SaqueEDeposito({ carteira, onMudou }: { carteira: CartaoConta; onMudou: () => void }) {
  const [contas, setContas] = useState<CartaoConta[]>([]);
  // idempotência: a mesma chave em toda tentativa de salvar estes dados
  const chaveDeEnvio = useRef(new ChaveDeEnvio()).current;
  const [registros, setRegistros] = useState<Registro[]>([]);
  const [tipo, setTipo] = useState<TipoDeSaque | null>(null);
  const [contaId, setContaId] = useState<number | null>(null);
  const [valor, setValor] = useState<number | null>(null);
  const [data, setData] = useState(hojeLocal());
  const [salvando, setSalvando] = useState(false);

  const moeda = moedaDaConta(carteira);

  const carregar = useCallback(() => {
    getCartoesContas(true).then((todas) => setContas(contasParaSaque(todas, moeda))).catch(() => {});
    getSaquesEDepositos(carteira.id).then(setRegistros).catch(() => {});
  }, [carteira.id, moeda]);

  useFocusEffect(carregar);

  function abrir(novo: TipoDeSaque) {
    chaveDeEnvio.renovar();
    setTipo(novo);
    // a última conta usada, ou a única que há
    setContaId((atual) => atual ?? (contas.length === 1 ? contas[0].id : null));
    setValor(null);
    setData(hojeLocal());
  }

  const podeSalvar = tipo !== null && contaId !== null && valor !== null && valor > 0 && data !== '' && !salvando;

  async function salvar() {
    if (!podeSalvar) return;
    setSalvando(true);
    try {
      const lancamento = lancamentoDoSaque(tipo!, carteira.id, contaId!, valor!, data);
      await registrarSaqueOuDeposito(lancamento, chaveDeEnvio.obter(lancamento));
      chaveDeEnvio.renovar();
      setTipo(null);
      carregar();
      onMudou();
      const negativo = await saldoNegativoDaCarteira(carteira.id);
      if (negativo !== null) notificar('Carteira negativa', `Saldo: ${formatCurrency(negativo, moeda)}. ${AVISO_SALDO_NEGATIVO}`);
    } catch (e: unknown) {
      notificar('Erro', mensagemDeErroAoSalvar(e));
    } finally {
      setSalvando(false);
    }
  }

  function confirmarDesfazer(r: Registro) {
    confirmar(
      {
        titulo: `Desfazer ${r.tipo === 'saque' ? 'o saque' : 'o depósito'}?`,
        mensagem: `${formatCurrency(r.valor, moeda)} em ${formatDate(r.data)}. Os dois saldos voltam.`,
        textoConfirmar: 'Desfazer',
      },
      async () => {
        try {
          await desfazerSaqueOuDeposito(r.id);
          carregar();
          onMudou();
        } catch (e: unknown) {
          notificar('Erro', (e as Error).message);
        }
      }
    );
  }

  return (
    <View style={styles.bloco}>
      <Text style={styles.titulo}>Saque e depósito</Text>

      {contas.length === 0 ? (
        <Text style={styles.ajuda}>
          Para registrar, é preciso uma conta do banco que você cadastrou ou gerencia, nesta moeda.
        </Text>
      ) : (
        <View style={styles.fichas}>
          {(['saque', 'deposito'] as const).map((t) => (
            <Pressable key={t} style={[styles.ficha, tipo === t && styles.fichaAtiva]} onPress={() => abrir(t)}>
              <Text style={[styles.fichaTexto, tipo === t && styles.fichaTextoAtivo]}>
                {t === 'saque' ? 'Saquei' : 'Depositei'}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      {tipo && (
        <>
          <Text style={styles.label}>{tipo === 'saque' ? 'De qual conta?' : 'Em qual conta?'}</Text>
          <View style={styles.fichas}>
            {contas.map((c) => (
              <Pressable key={c.id} style={[styles.ficha, contaId === c.id && styles.fichaAtiva]} onPress={() => setContaId(c.id)}>
                <Text style={[styles.fichaTexto, contaId === c.id && styles.fichaTextoAtivo]}>{c.nome}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Valor</Text>
          <CurrencyInput moeda={moeda} value={valor} onChange={setValor} />

          <Text style={styles.label}>Data</Text>
          <DatePickerField valor={data} onSelecionar={setData} />
          {antesDoValorNaMao(carteira, data) && (
            <Text style={styles.aviso}>
              Data anterior ao valor na mão ({formatDate(carteira.saldo_base_data!)}): o saldo da carteira não muda,
              porque esse dinheiro já estava contado. O da conta do banco muda.
            </Text>
          )}

          <Pressable style={[styles.botao, !podeSalvar && styles.botaoDesabilitado]} disabled={!podeSalvar} onPress={salvar}>
            <Text style={styles.botaoTexto}>{tipo === 'saque' ? 'Guardar saque' : 'Guardar depósito'}</Text>
          </Pressable>
          <Pressable style={styles.cancelar} onPress={() => setTipo(null)}>
            <Text style={styles.link}>Cancelar</Text>
          </Pressable>
        </>
      )}

      {registros.map((r) => (
        <View key={r.id} style={styles.registro}>
          <View style={{ flex: 1 }}>
            <Text style={styles.registroTexto}>{rotuloDoSaque(r)}</Text>
            <Text style={styles.ajuda}>
              {formatDate(r.data)}
              {r.criada_por_nome ? ` · lançado por ${r.criada_por_nome}` : ''}
              {r.no_extrato ? ' · no extrato' : ''}
            </Text>
          </View>
          <Text style={styles.registroTexto}>
            {r.tipo === 'saque' ? '+' : '−'} {formatCurrency(r.valor, moeda)}
          </Text>
          {r.pode_desfazer && (
            <Pressable onPress={() => confirmarDesfazer(r)}>
              <Text style={styles.link}>Desfazer</Text>
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:             { gap: 8, marginTop: 28 },
  titulo:            { fontSize: 16, fontWeight: '600' },
  label:             { fontSize: 14, color: '#555', marginTop: 10 },
  ajuda:             { fontSize: 13, color: '#777' },
  aviso:             { fontSize: 13, color: '#e65100' },
  fichas:            { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ficha:             { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14 },
  fichaAtiva:        { borderColor: '#1565c0', backgroundColor: '#e3f2fd' },
  fichaTexto:        { fontSize: 14, color: '#555' },
  fichaTextoAtivo:   { color: '#1565c0', fontWeight: '600' },
  botao:             { backgroundColor: '#1565c0', borderRadius: 8, padding: 14, alignItems: 'center', marginTop: 8 },
  botaoDesabilitado: { opacity: 0.5 },
  botaoTexto:        { color: '#fff', fontWeight: '600', fontSize: 15 },
  cancelar:          { alignItems: 'center', padding: 8 },
  link:              { fontSize: 14, color: '#1565c0' },
  registro:          { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#f5f5f5', borderRadius: 8, padding: 12 },
  registroTexto:     { fontSize: 14 },
});
