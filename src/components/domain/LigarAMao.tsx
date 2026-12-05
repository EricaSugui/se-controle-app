import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { getOpcoesDeTransferencia } from '@/src/services/api/importacoesExtrato';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { textoDaDiferenca, textoDaRegistrada, textoDoPar, tituloDoPar } from '@/src/utils/transferencia';
import { cores, raio } from '@/src/theme/tokens';
import type { DecisaoMovimentoInput, MovimentoRevisao, OpcoesDeTransferencia } from '@/src/types';

type Props = {
  movimento: MovimentoRevisao;
  saida: boolean;
  onEscolher: (decisao: DecisaoMovimentoInput | null) => void;
};

// Ligar à mão, quando os valores ou as datas não batem: mostra os dois valores
// e a diferença antes de concluir. Cada conta usa o valor da própria linha.
export function LigarAMao({ movimento: m, saida, onEscolher }: Props) {
  const [opcoes, setOpcoes] = useState<OpcoesDeTransferencia | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [chave, setChave] = useState<string | null>(null);

  useEffect(() => {
    getOpcoesDeTransferencia(m.id).then(setOpcoes).catch((e: unknown) => setErro((e as Error).message));
  }, [m.id]);

  if (erro) return <Text style={styles.erro}>{erro}</Text>;
  if (!opcoes) return <ActivityIndicator />;

  function opcao(id: string, titulo: string, detalhe: string, valor: number, decisao: DecisaoMovimentoInput) {
    const ativa = chave === id;
    return (
      <Pressable key={id} style={[styles.opcao, ativa && styles.ativa]} onPress={() => { setChave(id); onEscolher(decisao); }}>
        <Text style={styles.titulo}>{formatCurrency(Math.abs(valor))} · {titulo}</Text>
        <Text style={styles.detalhe}>{detalhe}</Text>
        {ativa && <Text style={styles.diferenca}>{textoDaDiferenca(Number(m.valor), valor)}</Text>}
      </Pressable>
    );
  }

  const vazio = opcoes.linhas.length + opcoes.transferencias.length === 0;
  return (
    <View style={styles.bloco}>
      {vazio && (
        <Text style={styles.detalhe}>
          Não há linha em aberto {saida ? 'de entrada' : 'de saída'} em outra conta até 15 dias desta. Importe o extrato da outra conta.
        </Text>
      )}
      {opcoes.transferencias.length > 0 && <Text style={styles.grupo}>Já registradas pelo outro lado</Text>}
      {opcoes.transferencias.map((t) => {
        const texto = textoDaRegistrada(t, saida);
        return opcao(`t${t.id}`, texto.titulo, texto.detalhe, t.valor, { transferencia_manual: { transferencia_id: t.id } });
      })}
      {opcoes.linhas.length > 0 && <Text style={styles.grupo}>Linhas de outros extratos</Text>}
      {opcoes.linhas.map((l) =>
        opcao(`l${l.movimento_id}`, tituloDoPar(m, l), textoDoPar(l), l.valor, { transferencia_manual: { movimento_id: l.movimento_id } })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:     { gap: 8 },
  grupo:     { fontSize: 14, fontWeight: '600', marginTop: 4 },
  opcao:     { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12, gap: 2 },
  ativa:     { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  titulo:    { fontSize: 14, fontWeight: '500' },
  detalhe:   { fontSize: 13, color: cores.textoMedio },
  diferenca: { fontSize: 13, fontWeight: '600', color: cores.textoForte, marginTop: 4 },
  erro:      { color: cores.negativo },
});
