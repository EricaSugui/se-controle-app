import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getHistoricoDaTransferencia } from '@/src/services/api/importacoesExtrato';
import { textoDoEvento } from '@/src/utils/transferencia';
import { cores } from '@/src/theme/tokens';
import type { EventoDaTransferencia } from '@/src/types';

export function HistoricoDaTransferencia({ transferenciaId }: { transferenciaId: number }) {
  const [eventos, setEventos] = useState<EventoDaTransferencia[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  function alternar() {
    if (eventos) return setEventos(null);
    setErro(null);
    getHistoricoDaTransferencia(transferenciaId).then(setEventos).catch((e: unknown) => setErro((e as Error).message));
  }

  return (
    <View style={styles.bloco}>
      <Pressable onPress={alternar}>
        <Text style={styles.link}>{eventos ? 'Esconder histórico' : 'Ver histórico'}</Text>
      </Pressable>
      {erro && <Text style={styles.erro}>{erro}</Text>}
      {eventos?.map((e, i) => (
        <Text key={i} style={styles.evento}>{textoDoEvento(e)}</Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:  { gap: 4 },
  link:   { color: cores.primaria, fontSize: 14, paddingVertical: 4 },
  evento: { fontSize: 13, color: cores.textoMedio },
  erro:   { fontSize: 13, color: cores.negativo },
});
