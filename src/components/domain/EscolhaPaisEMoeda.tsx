import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { PAISES_FISCAIS, ROTULO_PAIS } from '@/src/utils/fiscal';
import { MOEDAS, simboloDaMoeda } from '@/src/utils/moeda';
import { cores, raio } from '@/src/theme/tokens';
import type { MoedaEstrangeira, PaisFiscal } from '@/src/types';

type Props = {
  pais: PaisFiscal;
  moeda: MoedaEstrangeira;
  onEscolherPais: (pais: PaisFiscal) => void;
  onEscolherMoeda: (moeda: MoedaEstrangeira) => void;
  /** Só admin da casa muda; os outros veem. */
  podeEditar?: boolean;
  salvando?: boolean;
  /** Texto extra sob a moeda (ex.: a regra da trava). */
  ajudaDaMoeda?: string;
};

/**
 * As duas escolhas de uma casa (P2): de onde são as notas e contas dela
 * (ajuda a ler as notas) e a moeda dela (todo valor oficial fica nela).
 */
export function EscolhaPaisEMoeda({ pais, moeda, onEscolherPais, onEscolherMoeda, podeEditar = true, salvando = false, ajudaDaMoeda }: Props) {
  return (
    <View style={styles.secao}>
      <Text style={styles.titulo}>De onde são as notas e contas desta casa?</Text>
      <View style={styles.chips}>
        {PAISES_FISCAIS.map((p) => (
          <Pressable key={p} style={[styles.chip, p === pais && styles.chipAtivo]} onPress={() => onEscolherPais(p)} disabled={!podeEditar || salvando}>
            <Text style={[styles.chipTexto, p === pais && styles.chipTextoAtivo]}>{ROTULO_PAIS[p]}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.ajuda}>Serve para entender datas como 03/11 nas notas que não mostram a moeda. "Várias" se as notas vêm de países diferentes.</Text>

      <Text style={[styles.titulo, styles.espaco]}>Moeda desta casa</Text>
      <View style={styles.chips}>
        {MOEDAS.map((m) => (
          <Pressable key={m.codigo} style={[styles.chip, m.codigo === moeda && styles.chipAtivo]} onPress={() => onEscolherMoeda(m.codigo)} disabled={!podeEditar || salvando}>
            <Text style={[styles.chipTexto, m.codigo === moeda && styles.chipTextoAtivo]}>{`${m.nome} (${simboloDaMoeda(m.codigo)})`}</Text>
          </Pressable>
        ))}
        {salvando && <ActivityIndicator size="small" />}
      </View>
      <Text style={styles.ajuda}>
        Todos os saldos e valores oficiais ficam nesta moeda. {ajudaDaMoeda ?? ''}
        {podeEditar ? '' : ' Só o admin da casa muda.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  secao:          { gap: 8, marginTop: 8 },
  titulo:         { fontSize: 14, fontWeight: '600', color: cores.textoMedio },
  espaco:         { marginTop: 10 },
  chips:          { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  chip:           { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 14 },
  chipAtivo:      { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  chipTexto:      { fontSize: 14, color: cores.textoMedio },
  chipTextoAtivo: { color: cores.primaria, fontWeight: '600' },
  ajuda:          { fontSize: 12, color: cores.textoSuave },
});
