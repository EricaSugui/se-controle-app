import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getCasas } from '@/src/services/api/casas';
import { definirPaisDaCasa } from '@/src/services/api/fiscal';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { PAISES_FISCAIS, ROTULO_PAIS } from '@/src/utils/fiscal';
import { cores, raio } from '@/src/theme/tokens';
import { jornadaFiscalAtiva } from '@/src/utils/recursos';
import type { Casa, PaisFiscal } from '@/src/types';

type Props = {
  /** Uma casa compartilhada; omita e use `pessoal` para o espaço pessoal. */
  casaId?: number;
  pessoal?: boolean;
  /** Só admin da casa muda; os outros veem o país. */
  podeEditar: boolean;
};

/**
 * País da casa para fins de imposto (separado da moeda). Decide quais
 * naturezas de despesa dedutível a casa oferece; hoje só o Brasil tem. Trocar
 * de país desfaz as marcações de dedutível já feitas na casa.
 */
export function SeletorPaisDaCasa({ casaId, pessoal = false, podeEditar }: Props) {
  const [casa, setCasa] = useState<Casa | null>(null);
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(() => {
    getCasas()
      .then((todas) => setCasa(pessoal ? todas.find((c) => c.pessoal) ?? null : todas.find((c) => c.id === casaId) ?? null))
      .catch(() => setCasa(null));
  }, [casaId, pessoal]);

  useFocusEffect(carregar);

  if (!casa) return null;
  const atual: PaisFiscal = casa.pais ?? 'BR';

  function escolher(pais: PaisFiscal) {
    if (!casa || pais === atual || salvando) return;
    confirmar(
      {
        titulo: `Trocar o país para ${ROTULO_PAIS[pais]}?`,
        mensagem: 'As marcações de dedutível feitas nesta casa serão desfeitas, porque cada país tem as suas naturezas.',
        textoConfirmar: 'Trocar',
      },
      async () => {
        setSalvando(true);
        try {
          await definirPaisDaCasa(casa.id, pais);
          carregar();
        } catch (e: unknown) {
          notificar('Erro', (e as Error).message);
        } finally {
          setSalvando(false);
        }
      }
    );
  }

  return (
    <View style={styles.secao}>
      <Text style={styles.titulo}>País da casa</Text>
      <View style={styles.chips}>
        {PAISES_FISCAIS.map((p) => {
          const ativo = p === atual;
          return (
            <Pressable key={p} style={[styles.chip, ativo && styles.chipAtivo]} onPress={() => escolher(p)} disabled={!podeEditar || salvando}>
              <Text style={[styles.chipTexto, ativo && styles.chipTextoAtivo]}>{ROTULO_PAIS[p]}</Text>
            </Pressable>
          );
        })}
        {salvando && <ActivityIndicator size="small" />}
      </View>
      <Text style={styles.ajuda}>
        {jornadaFiscalAtiva
          ? 'Decide quais despesas podem ser marcadas como dedutíveis (hoje só o Brasil tem regras) e ajuda a ler as notas.'
          : 'Ajuda a ler as notas desta casa (data e moeda).'}
        {podeEditar ? '' : ' Só o admin da casa muda.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  secao:          { gap: 8, marginTop: 8 },
  titulo:         { fontSize: 14, fontWeight: '600', color: cores.textoMedio, textTransform: 'uppercase', letterSpacing: 0.5 },
  chips:          { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  chip:           { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 14 },
  chipAtivo:      { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  chipTexto:      { fontSize: 14, color: cores.textoMedio },
  chipTextoAtivo: { color: cores.primaria, fontWeight: '600' },
  ajuda:          { fontSize: 12, color: cores.textoSuave },
});
