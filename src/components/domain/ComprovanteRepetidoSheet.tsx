import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/src/components/ui/Button';
import { Sheet } from '@/src/components/ui/Sheet';
import { cores } from '@/src/theme/tokens';

export type PerguntaDeEnvio = { titulo: string; mensagem: string; enviarMesmoAssim: () => void; desistir: () => void };

/**
 * Antes de guardar um arquivo que parece repetido (ou que a pessoa já tinha
 * apagado). Janela própria porque o confirm do navegador não deixa dar nome
 * aos botões. Nada foi guardado ainda: fechar é não enviar.
 */
export function ComprovanteRepetidoSheet({ pergunta }: { pergunta: PerguntaDeEnvio | null }) {
  return (
    <Sheet visivel={pergunta != null} titulo={pergunta?.titulo ?? ''} onFechar={() => pergunta?.desistir()}>
      <View style={styles.corpo}>
        <Text style={styles.mensagem}>{pergunta?.mensagem}</Text>
        <Button label="Enviar mesmo assim" onPress={() => pergunta?.enviarMesmoAssim()} />
        <Button label="Não enviar" variant="outline" onPress={() => pergunta?.desistir()} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  corpo:    { gap: 12 },
  mensagem: { fontSize: 14, color: cores.textoMedio, marginBottom: 4 },
});
