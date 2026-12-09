import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { getDividas } from '@/src/services/api/dividas';
import { cores } from '@/src/theme/tokens';
import { formatCurrency } from '@/src/utils/formatters';
import type { Divida } from '@/src/types';

/** A entrada do extrato é o dinheiro de um empréstimo seu: escolher qual dívida. Não é receita. */
export function CreditoDeDivida({ dividaId, onEscolher }: { dividaId: number | null; onEscolher: (id: number) => void }) {
  const [dividas, setDividas] = useState<Divida[] | null>(null);

  useEffect(() => {
    getDividas().then(setDividas).catch(() => setDividas([]));
  }, []);

  if (!dividas) return <ActivityIndicator />;
  if (dividas.length === 0) {
    return <Text style={styles.ajuda}>Você ainda não cadastrou nenhuma dívida. Cadastre em Mais → Dívidas e volte aqui.</Text>;
  }
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.ajuda}>Este dinheiro é de qual empréstimo? Ele não conta como receita.</Text>
      {dividas.map((d) => (
        <Pressable key={d.id} style={[styles.item, dividaId === d.id && styles.ativo]} onPress={() => onEscolher(d.id)} accessibilityRole="button">
          <Text style={styles.titulo}>{d.descricao}</Text>
          <Text style={styles.ajuda}>Recebido {formatCurrency(d.principal)} · {d.quantidade_parcelas} parcelas</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  item:   { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, gap: 2 },
  ativo:  { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  titulo: { fontSize: 15, fontWeight: '600', color: cores.textoForte },
  ajuda:  { fontSize: 13, color: '#777' },
});
