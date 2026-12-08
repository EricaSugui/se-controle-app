import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/src/context/AuthContext';
import { useMoedas } from '@/src/context/MoedasContext';
import { definirPaisDeResidencia } from '@/src/services/api/auth';
import { PAISES_DE_RESIDENCIA, type PaisDeResidencia } from '@/src/utils/paisDeResidencia';
import { simboloDaMoeda } from '@/src/utils/moeda';
import { cores, raio } from '@/src/theme/tokens';

// Pergunta uma vez, depois do login, de quem ainda não disse onde mora: o país
// decide a moeda do espaço pessoal. Plano: se-controle-workspace,
// docs/planos/espaco-por-moeda.md.
export function PerguntaPaisDeResidencia() {
  const { refreshUser } = useAuth();
  const { recarregar } = useMoedas();
  const [escolhido, setEscolhido] = useState<PaisDeResidencia | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function confirmar() {
    if (!escolhido) return;
    setSalvando(true);
    setErro(null);
    try {
      await definirPaisDeResidencia(escolhido);
      await recarregar(); // o espaço pessoal pode ter mudado de moeda
      await refreshUser(); // some a pergunta: o back agora devolve o país
    } catch (e: unknown) {
      setErro((e as Error).message);
      setSalvando(false);
    }
  }

  return (
    <View style={styles.tela}>
      <View style={styles.caixa}>
        <Text style={styles.titulo}>Onde você mora?</Text>
        <Text style={styles.ajuda}>
          O país define a moeda do seu espaço pessoal. Dá para ter contas e espaços em outras moedas depois.
        </Text>

        {PAISES_DE_RESIDENCIA.map((p) => {
          const ativo = escolhido === p.codigo;
          return (
            <Pressable key={p.codigo} style={[styles.opcao, ativo && styles.opcaoAtiva]} onPress={() => setEscolhido(p.codigo)} disabled={salvando}>
              <Text style={[styles.opcaoTexto, ativo && styles.opcaoTextoAtivo]}>{p.nome}</Text>
              <Text style={styles.moeda}>{simboloDaMoeda(p.moeda)}</Text>
            </Pressable>
          );
        })}

        {erro && <Text style={styles.erro}>{erro}</Text>}

        <Pressable style={[styles.botao, (!escolhido || salvando) && styles.botaoDesabilitado]} onPress={confirmar} disabled={!escolhido || salvando}>
          {salvando ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={styles.botaoTexto}>Continuar</Text>}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela:               { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: cores.fundo },
  caixa:              { width: '100%', maxWidth: 420, gap: 12 },
  titulo:             { fontSize: 22, fontWeight: '700', color: cores.textoForte },
  ajuda:              { fontSize: 14, color: cores.textoMedio },
  opcao:              { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 14 },
  opcaoAtiva:         { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  opcaoTexto:         { fontSize: 16, color: cores.texto },
  opcaoTextoAtivo:    { color: cores.primaria, fontWeight: '700' },
  moeda:              { fontSize: 14, color: cores.textoSuave },
  erro:               { fontSize: 13, color: cores.negativo },
  botao:              { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center', marginTop: 8 },
  botaoDesabilitado:  { opacity: 0.5 },
  botaoTexto:         { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
});
