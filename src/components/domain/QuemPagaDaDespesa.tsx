import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SeletorDePessoa } from '@/src/components/ui/SeletorDePessoa';
import { somaDosPercentuais, type QuemPaga } from '@/src/utils/quemPaga';
import type { MembroCasa } from '@/src/types';
import { cores, raio } from '@/src/theme/tokens';

const MODOS: { valor: QuemPaga['modo']; label: string }[] = [
  { valor: 'casa', label: 'Padrão da casa' },
  { valor: 'uma', label: 'Uma pessoa vai pagar' },
  { valor: 'dividir', label: 'Dividir' },
];

type Props = { valor: QuemPaga; onChange: (valor: QuemPaga) => void; membros: MembroCasa[] };

export function QuemPagaDaDespesa({ valor, onChange, membros }: Props) {
  const soma = somaDosPercentuais(valor, membros.map((m) => m.pessoa_id));
  return (
    <View style={styles.bloco}>
      <Text style={styles.label}>Quem paga no acerto</Text>
      <View style={styles.opcoes}>
        {MODOS.map((m) => (
          <Pressable key={m.valor} style={[styles.opcao, valor.modo === m.valor && styles.opcaoAtiva]} onPress={() => onChange({ ...valor, modo: m.valor })}>
            <Text style={[styles.opcaoTexto, valor.modo === m.valor && styles.opcaoTextoAtivo]}>{m.label}</Text>
          </Pressable>
        ))}
      </View>

      {valor.modo === 'casa' && <Text style={styles.hint}>Segue o combinado de custeio do mês.</Text>}

      {valor.modo === 'uma' && (
        <>
          <SeletorDePessoa
            pessoas={membros.map((m) => ({ id: m.pessoa_id, nome: m.nome }))}
            valor={valor.pessoaId}
            titulo="Quem vai pagar"
            onChange={(pessoaId) => onChange({ ...valor, pessoaId })}
          />
          <Text style={styles.hint}>
            Só quem for escolhido deve esta despesa. Quando o dinheiro chegar, registre no acerto de contas, em
            "Registrar pagamento".
          </Text>
        </>
      )}

      {valor.modo === 'dividir' && (
        <>
          {membros.map((m) => (
            <View key={m.pessoa_id} style={styles.linha}>
              <Text style={styles.nome}>{m.nome}</Text>
              <TextInput
                style={styles.percentual}
                value={valor.percentuais[m.pessoa_id] ?? ''}
                onChangeText={(t) => onChange({ ...valor, percentuais: { ...valor.percentuais, [m.pessoa_id]: t } })}
                placeholder="0"
                keyboardType="decimal-pad"
                accessibilityLabel={`Percentual de ${m.nome}`}
              />
              <Text style={styles.nome_pct}>%</Text>
            </View>
          ))}
          <Text style={[styles.hint, Math.abs(soma - 100) >= 0.01 && styles.alerta]}>
            Soma: {String(soma).replace('.', ',')}% (precisa fechar em 100%).
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:           { gap: 6 },
  label:           { fontSize: 14, color: '#555', marginTop: 10 },
  opcoes:          { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opcao:           { borderWidth: 1, borderColor: '#ccc', borderRadius: raio.md, paddingVertical: 10, paddingHorizontal: 14 },
  opcaoAtiva:      { borderColor: '#1565c0', backgroundColor: '#e3f2fd' },
  opcaoTexto:      { fontSize: 14, color: '#555' },
  opcaoTextoAtivo: { color: '#1565c0', fontWeight: '600' },
  linha:           { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nome:            { flex: 1, fontSize: 14, color: cores.textoForte },
  nome_pct:        { fontSize: 14, color: '#555' },
  percentual:      { borderWidth: 1, borderColor: '#ccc', borderRadius: raio.md, padding: 8, fontSize: 16, width: 80, textAlign: 'right' },
  hint:            { fontSize: 13, color: '#777' },
  alerta:          { color: cores.negativo },
});
