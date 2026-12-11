import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { getFaturasCandidatas } from '@/src/services/api/importacoesExtrato';
import { detalheDaCandidata, rotuloDaFatura } from '@/src/utils/pagamentoDeFatura';
import { cores, raio } from '@/src/theme/tokens';
import type { FaturaCandidata } from '@/src/types';

// Qual fatura a saída pagou (pagamento de fatura unido, back 3.62.0). As faturas
// dos cartões da titular que vencem perto, na ordem do back; "sem fatura" vale
// para cartão fora do Tenência.

type Props = {
  movimentoId: number;
  /** As da revisão; ausentes (linha que não parecia pagamento de fatura), vêm do back. */
  candidatas?: FaturaCandidata[];
  escolha: number | null;
  onEscolher: (faturaId: number | null) => void;
  /** Com par no cartão: só as faturas desse cartão. */
  soDoCartao?: number | null;
};

export function FaturaDoPagamento({ movimentoId, candidatas, escolha, onEscolher, soDoCartao = null }: Props) {
  const [buscadas, setBuscadas] = useState<FaturaCandidata[] | null>(candidatas ?? null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (candidatas) {
      setBuscadas(candidatas);
      return;
    }
    let vivo = true;
    getFaturasCandidatas(movimentoId)
      .then((r) => vivo && setBuscadas(r.candidatas))
      .catch((e: Error) => vivo && setErro(e.message));
    return () => { vivo = false; };
  }, [movimentoId, candidatas]);

  if (erro) return <Text style={styles.ajuda}>Não deu para buscar as faturas: {erro}</Text>;
  if (!buscadas) return <ActivityIndicator />;
  const lista = soDoCartao ? buscadas.filter((c) => c.cartao_conta_id === soDoCartao) : buscadas;

  return (
    <View style={styles.bloco}>
      <Text style={styles.titulo}>Qual fatura foi paga?</Text>
      {lista.length === 0 && (
        <Text style={styles.ajuda}>Nenhuma fatura de cartão seu vence perto desta data. A linha fica só como pagamento de fatura.</Text>
      )}
      {lista.map((c) => (
        <Pressable key={c.fatura_id} style={[styles.opcao, escolha === c.fatura_id && styles.ativa]} onPress={() => onEscolher(c.fatura_id)}>
          <Text style={styles.opcaoTitulo}>{rotuloDaFatura(c)}</Text>
          <Text style={styles.detalhe}>{detalheDaCandidata(c)}</Text>
        </Pressable>
      ))}
      <Pressable style={[styles.opcao, escolha === null && styles.ativa]} onPress={() => onEscolher(null)}>
        <Text style={styles.opcaoTitulo}>{soDoCartao ? 'A mais provável' : 'Sem fatura'}</Text>
        <Text style={styles.detalhe}>
          {soDoCartao
            ? 'O Tenência escolhe a fatura do cartão que vence mais perto.'
            : 'Cartão que não está no Tenência, ou ligar depois pela tela da fatura.'}
        </Text>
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
