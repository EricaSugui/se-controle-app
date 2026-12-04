import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { getComprasParaIdentificar } from '@/src/services/api/compras';
import { getComprasParaEstorno } from '@/src/services/api/importacoesExtrato';
import { escolhasDoEstorno, motivosDaCompraParaEstorno } from '@/src/utils/estorno';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { cores, raio } from '@/src/theme/tokens';
import type { CompraParaEstorno, DecisaoMovimentoInput } from '@/src/types';

type Props = {
  /** A linha do extrato em revisão, ou o estorno que ficou a identificar. */
  de: { movimentoId: number } | { estornoId: number };
  /** O que concluir, ou null enquanto falta escolher. */
  onEscolher: (decisao: DecisaoMovimentoInput | null) => void;
};

// "De qual compra?": a entrada do extrato é o dinheiro de uma despesa
// voltando. A lista vem do backend já na ordem das mais prováveis.
export function ComprasParaEstorno({ de, onEscolher }: Props) {
  const movimentoId = 'movimentoId' in de ? de.movimentoId : null;
  const estornoId = 'estornoId' in de ? de.estornoId : null;
  const [selecionadaId, setSelecionadaId] = useState<number | null>(null);
  const [chave, setChave] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [opcoes, setOpcoes] = useState<CompraParaEstorno[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let atual = true;
    // espera a pessoa parar de digitar
    const espera = setTimeout(
      () => {
        (movimentoId != null ? getComprasParaEstorno(movimentoId, busca) : getComprasParaIdentificar(estornoId!, busca))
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
  }, [movimentoId, estornoId, busca]);

  function selecionar(o: CompraParaEstorno) {
    const escolhas = escolhasDoEstorno(o, formatDate);
    setSelecionadaId(o.id);
    setChave(null);
    // sem estorno igual esperando, escolher a despesa já basta
    onEscolher(escolhas.length === 1 && escolhas[0].chave === 'novo' ? escolhas[0].decisao : null);
  }

  return (
    <View style={styles.bloco}>
      <Text style={styles.pergunta}>De qual compra?</Text>
      <TextInput
        style={styles.input}
        value={busca}
        onChangeText={(t) => {
          setBusca(t);
          setSelecionadaId(null);
          onEscolher(null);
        }}
        placeholder="Buscar pela descrição"
      />
      {erro && <Text style={styles.erro}>{erro}</Text>}
      {!erro && opcoes == null && <ActivityIndicator />}
      {opcoes?.length === 0 && (
        <Text style={styles.ajuda}>
          Nenhuma despesa comporta esse valor. Se a compra ainda não está no Tenência, lance a despesa primeiro e volte
          aqui.
        </Text>
      )}
      {opcoes?.map((o) => {
        const motivos = motivosDaCompraParaEstorno(o);
        const selecionada = selecionadaId === o.id;
        const escolhas = selecionada && o.estornos_iguais?.length ? escolhasDoEstorno(o, formatDate) : [];
        return (
          <View key={o.id} style={styles.bloco}>
            <Pressable style={[styles.opcao, selecionada && styles.opcaoAtiva]} onPress={() => selecionar(o)}>
              <Text style={styles.titulo}>{o.descricao || o.categoria_nome || 'Despesa'}</Text>
              <Text style={styles.detalhe}>
                {formatCurrency(o.valor)}
                {o.total_parcelas > 1 ? ` em ${o.total_parcelas}x` : ''} · {formatDate(o.data)} · {o.casa_nome}
                {o.categoria_nome ? ` · ${o.categoria_nome}` : ''}
              </Text>
              {o.estornado > 0 && <Text style={styles.detalhe}>Já voltaram {formatCurrency(o.estornado)}</Text>}
              {o.estornos_iguais?.length > 0 && <Text style={styles.motivos}>Já tem um estorno deste valor registrado</Text>}
              {motivos && <Text style={styles.motivos}>{motivos}</Text>}
            </Pressable>
            {escolhas.map((e) => (
              <Pressable
                key={e.chave}
                style={[styles.opcao, styles.escolha, chave === e.chave && styles.opcaoAtiva]}
                onPress={() => {
                  setChave(e.chave);
                  onEscolher(e.decisao);
                }}
              >
                <Text style={styles.titulo}>{e.rotulo}</Text>
                <Text style={styles.detalhe}>{e.detalhe}</Text>
              </Pressable>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:      { gap: 8 },
  pergunta:   { fontSize: 15, fontWeight: '600' },
  input:      { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12, fontSize: 15 },
  opcao:      { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12 },
  opcaoAtiva: { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  escolha:    { marginLeft: 16 },
  titulo:     { fontSize: 14, fontWeight: '500' },
  detalhe:    { fontSize: 13, color: cores.textoMedio },
  motivos:    { fontSize: 12, color: cores.primaria, marginTop: 2 },
  ajuda:      { fontSize: 13, color: cores.textoSuave },
  erro:       { fontSize: 13, color: cores.negativo },
});
