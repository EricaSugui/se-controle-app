import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { getDespesasParaVincular } from '@/src/services/api/importacoesExtrato';
import { decisaoDaDespesa, ehParceladaSemParcela } from '@/src/utils/vinculosDaLinha';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { formatarEmMoeda } from '@/src/utils/moeda';
import { cores, raio } from '@/src/theme/tokens';
import type { DespesaParaVincular } from '@/src/types';

type Props = {
  movimentoId: number;
  /** O que ligar, ou null enquanto falta escolher (inclusive a parcela). */
  onEscolher: (entrada: { compra_id: number; parcela?: number } | null) => void;
  /** A despesa marcada (ou null), para quem precisa do valor e da situação dela. */
  onDespesa?: (d: DespesaParaVincular | null) => void;
};

// "Ligar outra despesa": as despesas de todas as casas da pessoa que ainda
// podem explicar parte da linha. Sem texto, as próximas da data (as de valor
// igual ao que falta vêm primeiro); com texto ou valor, qualquer data.
export function LigarOutraDespesa({ movimentoId, onEscolher, onDespesa }: Props) {
  const [busca, setBusca] = useState('');
  const [opcoes, setOpcoes] = useState<DespesaParaVincular[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [selecionadaId, setSelecionadaId] = useState<number | null>(null);
  const [parcela, setParcela] = useState<number | null>(null);

  useEffect(() => {
    let atual = true;
    const espera = setTimeout(
      () => {
        getDespesasParaVincular(movimentoId, busca)
          .then((l) => {
            if (!atual) return;
            setOpcoes(l);
            setErro(null);
          })
          .catch((e: Error) => atual && setErro(e.message));
      },
      busca ? 300 : 0
    );
    return () => {
      atual = false;
      clearTimeout(espera);
    };
  }, [movimentoId, busca]);

  function escolher(d: DespesaParaVincular, numero: number | null) {
    setSelecionadaId(d.id);
    setParcela(numero);
    onDespesa?.(d);
    onEscolher(ehParceladaSemParcela(d, numero) ? null : decisaoDaDespesa(d, numero));
  }

  return (
    <View style={styles.bloco}>
      <Text style={styles.pergunta}>Qual outra despesa?</Text>
      <TextInput
        style={styles.input}
        value={busca}
        onChangeText={(t) => {
          setBusca(t);
          setSelecionadaId(null);
          onEscolher(null);
          onDespesa?.(null);
        }}
        placeholder="Buscar pela descrição ou pelo valor"
      />
      {erro && <Text style={styles.erro}>{erro}</Text>}
      {!erro && opcoes == null && <ActivityIndicator />}
      {opcoes?.length === 0 && (
        <Text style={styles.ajuda}>
          {busca.trim()
            ? 'Nenhuma despesa encontrada. Confira o texto ou o valor.'
            : 'Nenhuma despesa livre perto desta data. Busque pelo nome ou pelo valor, ou crie a despesa.'}
        </Text>
      )}
      {opcoes?.map((d) => {
        const selecionada = selecionadaId === d.id;
        const parcelada = d.total_parcelas > 1;
        return (
          <View key={d.id} style={styles.bloco}>
            <Pressable style={[styles.opcao, selecionada && styles.opcaoAtiva]} onPress={() => escolher(d, parcela && selecionada ? parcela : null)}>
              <Text style={styles.titulo}>{d.descricao || d.categoria_nome || 'Despesa'}</Text>
              <Text style={styles.detalhe}>
                {formatCurrency(d.valor)}
                {parcelada ? ` em ${d.total_parcelas}x` : ''} · {formatDate(d.data)} · {d.casa_nome}
                {d.categoria_nome ? ` · ${d.categoria_nome}` : ''}
              </Text>
              {d.moeda_original && d.valor_original != null && (
                <Text style={styles.detalhe}>{formatarEmMoeda(d.valor_original, d.moeda_original)}</Text>
              )}
              {d.valor_igual_a_diferenca && <Text style={styles.destaque}>Valor igual ao que falta</Text>}
            </Pressable>
            {selecionada && parcelada && d.parcela_sugerida == null && (
              <View style={styles.parcelas}>
                <Text style={styles.ajuda}>Qual parcela a linha representa?</Text>
                <View style={styles.linhaParcelas}>
                  {d.parcelas_livres.map((n) => (
                    <Pressable key={n} style={[styles.parcela, parcela === n && styles.opcaoAtiva]} onPress={() => escolher(d, n)}>
                      <Text style={styles.titulo}>{n}/{d.total_parcelas}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
            {selecionada && parcelada && d.parcela_sugerida != null && (
              <Text style={styles.ajuda}>Parcela {parcela ?? d.parcela_sugerida} de {d.total_parcelas}, a mesma da linha do banco.</Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:        { gap: 8 },
  pergunta:     { fontSize: 15, fontWeight: '600' },
  input:        { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12, fontSize: 15 },
  opcao:        { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12 },
  opcaoAtiva:   { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  titulo:       { fontSize: 14, fontWeight: '500' },
  detalhe:      { fontSize: 13, color: cores.textoMedio },
  destaque:     { fontSize: 12, color: cores.primaria, marginTop: 2 },
  parcelas:     { gap: 6, marginLeft: 16 },
  linhaParcelas:{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  parcela:      { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 12 },
  ajuda:        { fontSize: 13, color: cores.textoSuave },
  erro:         { fontSize: 13, color: cores.negativo },
});
