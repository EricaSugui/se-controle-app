import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { getComprasParaEstorno } from '@/src/services/api/importacoesExtrato';
import { motivosDaCompraParaEstorno } from '@/src/utils/estorno';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { cores, raio } from '@/src/theme/tokens';
import type { CompraParaEstorno } from '@/src/types';

type Props = {
  movimentoId: number;
  selecionadaId: number | null;
  onSelecionar: (compraId: number | null) => void;
};

// "De qual compra?": a entrada do extrato é o dinheiro de uma despesa
// voltando. A lista vem do backend já na ordem das mais prováveis.
export function ComprasParaEstorno({ movimentoId, selecionadaId, onSelecionar }: Props) {
  const [busca, setBusca] = useState('');
  const [opcoes, setOpcoes] = useState<CompraParaEstorno[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let atual = true;
    // espera a pessoa parar de digitar
    const espera = setTimeout(
      () => {
        getComprasParaEstorno(movimentoId, busca)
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

  return (
    <View style={styles.bloco}>
      <Text style={styles.pergunta}>De qual compra?</Text>
      <TextInput
        style={styles.input}
        value={busca}
        onChangeText={(t) => {
          setBusca(t);
          onSelecionar(null);
        }}
        placeholder="Buscar pela descrição"
      />
      {erro && <Text style={styles.erro}>{erro}</Text>}
      {!erro && opcoes == null && <ActivityIndicator />}
      {opcoes?.length === 0 && (
        <Text style={styles.ajuda}>
          Nenhuma despesa comporta esse valor. Se a compra ainda não está no Tenência, lance a despesa primeiro e volte
          a esta linha.
        </Text>
      )}
      {opcoes?.map((o) => {
        const motivos = motivosDaCompraParaEstorno(o);
        return (
          <Pressable key={o.id} style={[styles.opcao, selecionadaId === o.id && styles.opcaoAtiva]} onPress={() => onSelecionar(o.id)}>
            <Text style={styles.titulo}>{o.descricao || o.categoria_nome || 'Despesa'}</Text>
            <Text style={styles.detalhe}>
              {formatCurrency(o.valor)}
              {o.total_parcelas > 1 ? ` em ${o.total_parcelas}x` : ''} · {formatDate(o.data)} · {o.casa_nome}
              {o.categoria_nome ? ` · ${o.categoria_nome}` : ''}
            </Text>
            {o.estornado > 0 && <Text style={styles.detalhe}>Já voltaram {formatCurrency(o.estornado)}</Text>}
            {motivos && <Text style={styles.motivos}>{motivos}</Text>}
          </Pressable>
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
  titulo:     { fontSize: 14, fontWeight: '500' },
  detalhe:    { fontSize: 13, color: cores.textoMedio },
  motivos:    { fontSize: 12, color: cores.primaria, marginTop: 2 },
  ajuda:      { fontSize: 13, color: cores.textoSuave },
  erro:       { fontSize: 13, color: cores.negativo },
});
