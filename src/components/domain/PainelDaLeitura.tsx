import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Button } from '@/src/components/ui/Button';
import { esquecerLeituraDisponivel } from '@/src/hooks/useLeituraDisponivel';
import { getPainelDaLeitura, liberarLeitura, revogarLeitura, type Liberacao, type PainelDaLeitura as Painel } from '@/src/services/api/admin';
import { cores, raio } from '@/src/theme/tokens';
import { confirmar, notificar } from '@/src/utils/confirmar';

const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

/** Aba "Leitura da nota" da Administração: quem pode usar e quanto se usou no mês. */
export function PainelDaLeitura() {
  const [painel, setPainel] = useState<Painel | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(() => {
    setErro(null);
    getPainelDaLeitura()
      .then(setPainel)
      .catch((e: Error) => setErro(e.message));
  }, []);

  useFocusEffect(carregar);

  function mudou() {
    esquecerLeituraDisponivel(); // a própria conta pode ter entrado ou saído da lista
    carregar();
  }

  async function liberar() {
    if (!email.trim()) return notificar('Atenção', 'Informe o e-mail.');
    setSalvando(true);
    try {
      await liberarLeitura(email.trim());
      setEmail('');
      mudou();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  function pedirRevogacao(l: Liberacao) {
    confirmar({ titulo: 'Revogar', mensagem: `Tirar a leitura da nota de ${l.email}?`, textoConfirmar: 'Revogar' }, async () => {
      try {
        await revogarLeitura(l.id);
        mudou();
      } catch (e: unknown) {
        notificar('Erro', (e as Error).message);
      }
    });
  }

  if (erro) {
    return (
      <View style={styles.centro}>
        <Text style={styles.erro}>{erro}</Text>
        <Pressable onPress={carregar} style={styles.link}>
          <Text style={styles.azul}>Tentar novamente</Text>
        </Pressable>
      </View>
    );
  }
  if (!painel) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const ativas = painel.liberacoes.filter((l) => !l.revogado_em);
  const revogadas = painel.liberacoes.filter((l) => l.revogado_em);
  const { todos, emails } = painel.configuracao;

  return (
    <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
      {!painel.ambiente_le && <Text style={styles.aviso}>Este ambiente não tem o serviço de leitura configurado: ninguém vê o botão "Ler a nota".</Text>}

      <View style={styles.cartao}>
        <Text style={styles.numero}>{painel.leituras_no_mes}</Text>
        <Text style={styles.suave}>{painel.leituras_no_mes === 1 ? 'leitura neste mês' : 'leituras neste mês'}</Text>
      </View>

      <Text style={styles.titulo}>Liberar para um e-mail</Text>
      <TextInput
        style={styles.campo}
        value={email}
        onChangeText={setEmail}
        placeholder="e-mail de login da pessoa"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={liberar}
      />
      <Button label="Liberar" loading={salvando} onPress={liberar} />

      <Text style={styles.titulo}>Liberados</Text>
      {todos && <Text style={styles.aviso}>A configuração do servidor libera todas as contas: revogar aqui não tem efeito.</Text>}
      {emails.map((e) => (
        <View key={e} style={styles.item}>
          <View style={styles.info}>
            <Text style={styles.email}>{e}</Text>
            <Text style={styles.suave}>pela configuração do servidor</Text>
          </View>
        </View>
      ))}
      {ativas.map((l) => (
        <View key={l.id} style={styles.item}>
          <View style={styles.info}>
            <Text style={styles.email}>{l.email}</Text>
            <Text style={styles.suave}>desde {dia(l.liberado_em)}{l.liberado_por ? ` por ${l.liberado_por}` : ''}</Text>
          </View>
          <Pressable onPress={() => pedirRevogacao(l)} hitSlop={10} accessibilityRole="button">
            <Text style={styles.revogar}>Revogar</Text>
          </Pressable>
        </View>
      ))}
      {!todos && emails.length === 0 && ativas.length === 0 && <Text style={styles.suave}>Ninguém liberado.</Text>}

      {revogadas.length > 0 && (
        <>
          <Text style={styles.titulo}>Revogados</Text>
          {revogadas.map((l) => (
            <Text key={l.id} style={styles.suave}>
              {l.email}: de {dia(l.liberado_em)} a {dia(l.revogado_em as string)}{l.revogado_por ? `, revogado por ${l.revogado_por}` : ''}
            </Text>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centro:   { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  conteudo: { padding: 16, gap: 10 },
  cartao:   { backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 16, alignItems: 'center' },
  numero:   { fontSize: 28, fontWeight: '700', color: cores.textoForte },
  titulo:   { fontSize: 15, fontWeight: '600', marginTop: 8, color: cores.textoForte },
  campo:    { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12, fontSize: 15 },
  item:     { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 14 },
  info:     { flex: 1 },
  email:    { fontSize: 15, fontWeight: '500' },
  suave:    { fontSize: 13, color: cores.textoMedio },
  aviso:    { fontSize: 13, color: cores.textoForte, backgroundColor: cores.primariaSuave, borderRadius: raio.md, padding: 12 },
  revogar:  { color: '#c62828', fontSize: 14 },
  erro:     { color: '#c62828', textAlign: 'center', padding: 16 },
  link:     { padding: 10 },
  azul:     { color: cores.primaria },
});
