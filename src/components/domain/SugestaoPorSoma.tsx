import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { getCombinacoesPorSoma } from '@/src/services/api/importacoesExtrato';
import { entradasDaCombinacao, textoDaCombinacao } from '@/src/utils/vinculosDaLinha';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { cores, raio } from '@/src/theme/tokens';
import type { CombinacaoPorSoma } from '@/src/types';

type Props = {
  movimentoId: number;
  /** Liga todas as despesas da combinação, uma a uma. */
  onLigar: (entradas: { compra_id: number; parcela?: number }[]) => Promise<void>;
  /** Muda quando a linha muda (ligou ou soltou): a sugestão se refaz. */
  versao?: string;
};

// "Estas despesas somam o valor da linha": pares e trios de despesas ainda sem
// extrato. Só sugere; a pessoa confere e liga. Sem sugestão, não aparece.
export function SugestaoPorSoma({ movimentoId, onLigar, versao = '' }: Props) {
  const [combinacoes, setCombinacoes] = useState<CombinacaoPorSoma[] | null>(null);
  const [ligando, setLigando] = useState(false);

  useEffect(() => {
    let atual = true;
    setCombinacoes(null);
    getCombinacoesPorSoma(movimentoId)
      .then((c) => atual && setCombinacoes(c))
      .catch(() => atual && setCombinacoes([])); // a sugestão é um atalho: sem ela, a tela segue
    return () => {
      atual = false;
    };
  }, [movimentoId, versao]);

  if (combinacoes == null) return <ActivityIndicator />;
  if (combinacoes.length === 0) return null;

  async function ligar(c: CombinacaoPorSoma) {
    setLigando(true);
    try {
      await onLigar(entradasDaCombinacao(c));
    } finally {
      setLigando(false);
    }
  }

  return (
    <View style={styles.caixa}>
      <Text style={styles.titulo}>{combinacoes.length > 1 ? 'Estas despesas somam o valor (escolha uma)' : 'Estas despesas somam o valor'}</Text>
      {combinacoes.map((c, i) => (
        <View key={i} style={styles.combinacao}>
          <Text style={styles.resumo}>{textoDaCombinacao(c)}</Text>
          {c.despesas.map((d) => (
            <Text key={`${d.id}-${d.parcela ?? 0}`} style={styles.detalhe}>
              {d.descricao || d.categoria_nome || 'Despesa'} · {formatCurrency(d.valor)}
              {d.parcela ? ` · parcela ${d.parcela} de ${d.total_parcelas}` : ''} · {formatDate(d.data)} · {d.casa_nome}
            </Text>
          ))}
          <Pressable style={[styles.botao, ligando && styles.desabilitado]} disabled={ligando} onPress={() => ligar(c)}>
            {ligando ? <ActivityIndicator color="#fff" /> : <Text style={styles.botaoTexto}>Ligar as {c.despesas.length}</Text>}
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  caixa:       { gap: 8, backgroundColor: cores.primariaSuave, borderRadius: raio.md, padding: 12 },
  titulo:      { fontSize: 12, color: cores.primaria, fontWeight: '600', textTransform: 'uppercase' },
  combinacao:  { gap: 2 },
  resumo:      { fontSize: 14, fontWeight: '600', color: cores.textoForte },
  detalhe:     { fontSize: 13, color: cores.textoMedio },
  botao:       { backgroundColor: cores.primaria, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 12, alignSelf: 'flex-start', marginTop: 6 },
  botaoTexto:  { color: '#fff', fontWeight: '600', fontSize: 13 },
  desabilitado:{ opacity: 0.5 },
});
