import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatCurrency } from '@/src/utils/formatters';
import { textoDaOutraPonta } from '@/src/utils/pagamentoDeFatura';
import { cores, raio } from '@/src/theme/tokens';
import type { ParDeFatura } from '@/src/types';

// A outra ponta do mesmo pagamento de fatura (back 3.62.0): na conta, o crédito
// "PAGAMENTO" na fatura do cartão; no cartão, a saída da conta. Concluir com uma
// delas marca as duas, com a mesma fatura.

type Props = {
  pares: ParDeFatura[];
  escolha: number | null;
  onEscolher: (movimentoId: number | null) => void;
};

export function OutraPontaDoPagamento({ pares, escolha, onEscolher }: Props) {
  if (pares.length === 0) return null;
  const noCartao = pares[0].no_cartao;
  return (
    <View style={styles.bloco}>
      <Text style={styles.titulo}>{noCartao ? 'O crédito na fatura do cartão' : 'A saída na conta'}</Text>
      <Text style={styles.ajuda}>
        É o mesmo dinheiro visto do outro lado. Escolhendo, as duas linhas ficam como pagamento de fatura, sem decidir duas vezes.
      </Text>
      {pares.map((p) => (
        <Pressable key={p.movimento_id} style={[styles.opcao, escolha === p.movimento_id && styles.ativa]} onPress={() => onEscolher(p.movimento_id)}>
          <Text style={styles.opcaoTitulo}>{formatCurrency(Math.abs(p.valor))} · {textoDaOutraPonta(p)}</Text>
          <Text style={styles.detalhe}>
            {p.descricao}
            {p.dias_de_diferenca > 0 ? ` · ${p.dias_de_diferenca} ${p.dias_de_diferenca === 1 ? 'dia' : 'dias'} de diferença` : ''}
            {p.ja_marcada ? ' · já marcada como pagamento de fatura' : ''}
          </Text>
        </Pressable>
      ))}
      <Pressable style={[styles.opcao, escolha === null && styles.ativa]} onPress={() => onEscolher(null)}>
        <Text style={styles.opcaoTitulo}>Nenhuma destas</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:       { gap: 8 },
  titulo:      { fontSize: 14, fontWeight: '600', marginTop: 4 },
  opcao:       { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12 },
  ativa:       { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  opcaoTitulo: { fontSize: 14, fontWeight: '500' },
  detalhe:     { fontSize: 13, color: cores.textoMedio, marginTop: 2 },
  ajuda:       { fontSize: 13, color: cores.textoSuave },
});
