import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { definirPreferenciaDeComprovantes, getPreferenciaDeComprovantes } from '@/src/services/api/comprovantes';
import { notificar } from '@/src/utils/confirmar';
import { cores, raio } from '@/src/theme/tokens';

type Visibilidade = 'privado' | 'casa';

const OPCOES: { valor: Visibilidade; rotulo: string }[] = [
  { valor: 'privado', rotulo: '🔒 Só eu' },
  { valor: 'casa', rotulo: '👥 Toda a casa' },
];

/**
 * Quem vê os comprovantes que EU envio nesta casa, daqui em diante. É só o
 * ponto de partida: em cada comprovante dá para mudar ("Compartilhar com a
 * casa" / "Deixar privado"). Não muda o que já foi enviado.
 */
export function PreferenciaDeComprovantes({ casaId, aoMudar }: { casaId: number; aoMudar?: () => void }) {
  const [atual, setAtual] = useState<Visibilidade | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    setAtual(null);
    getPreferenciaDeComprovantes(casaId)
      .then((p) => setAtual(p.visibilidade_padrao))
      .catch(() => setAtual(null));
  }, [casaId]);

  async function escolher(v: Visibilidade) {
    if (v === atual || salvando) return;
    setSalvando(true);
    try {
      const p = await definirPreferenciaDeComprovantes(casaId, v);
      setAtual(p.visibilidade_padrao);
      aoMudar?.();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  if (atual == null) return null;

  return (
    <View style={styles.secao}>
      <Text style={styles.titulo}>Quem vê os comprovantes que eu envio</Text>
      <View style={styles.chips}>
        {OPCOES.map((o) => (
          <Pressable key={o.valor} style={[styles.chip, atual === o.valor && styles.chipAtivo]} onPress={() => escolher(o.valor)} disabled={salvando}>
            <Text style={[styles.chipTexto, atual === o.valor && styles.chipTextoAtivo]}>{o.rotulo}</Text>
          </Pressable>
        ))}
        {salvando && <ActivityIndicator size="small" />}
      </View>
      <Text style={styles.ajuda}>
        Vale para os próximos envios nesta casa. Em cada comprovante você pode mudar. O que já foi enviado não muda.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  secao:          { gap: 8 },
  titulo:         { fontSize: 14, fontWeight: '600', color: cores.textoMedio },
  chips:          { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  chip:           { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 14 },
  chipAtivo:      { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  chipTexto:      { fontSize: 14, color: cores.textoMedio },
  chipTextoAtivo: { color: cores.primaria, fontWeight: '600' },
  ajuda:          { fontSize: 12, color: cores.textoSuave },
});
