import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getCasas } from '@/src/services/api/casas';
import { cores, raio } from '@/src/theme/tokens';
import type { Casa } from '@/src/types';

/**
 * Onde os juros do empréstimo do banco viram despesa: no espaço pessoal (padrão) ou numa casa, onde entram no acerto
 * como pagos por você (a conta é sua).
 */
export function CasaDosJuros({ valor, onChange }: { valor: number | null; onChange: (casaId: number | null) => void }) {
  const [casas, setCasas] = useState<Casa[]>([]);

  useEffect(() => {
    getCasas()
      .then((cs) => setCasas(cs.filter((c) => !c.pessoal && (c.moeda ?? 'BRL') === 'BRL')))
      .catch(() => {});
  }, []);

  return (
    <View style={{ gap: 6 }}>
      <View style={styles.fichas}>
        {[{ id: null as number | null, nome: 'Só meus (pessoal)' }, ...casas.map((c) => ({ id: c.id as number | null, nome: c.nome }))].map((o) => (
          <Pressable key={String(o.id)} style={[styles.ficha, valor === o.id && styles.fichaAtiva]} onPress={() => onChange(o.id)} accessibilityRole="button">
            <Text style={[styles.fichaTexto, valor === o.id && styles.fichaTextoAtivo]}>{o.nome}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.ajuda}>
        {valor === null
          ? 'Os juros são só seus e não entram no acerto de nenhuma casa.'
          : 'Os juros viram despesa dessa casa, na sua conta, e entram no acerto como pagos por você.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fichas:          { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ficha:           { borderWidth: 1, borderColor: '#ccc', borderRadius: raio.md, paddingVertical: 10, paddingHorizontal: 14 },
  fichaAtiva:      { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  fichaTexto:      { fontSize: 14, color: '#555' },
  fichaTextoAtivo: { color: cores.primaria, fontWeight: '600' },
  ajuda:           { fontSize: 13, color: '#777' },
});
