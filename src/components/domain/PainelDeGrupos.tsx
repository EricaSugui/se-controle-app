import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Button } from '@/src/components/ui/Button';
import { esquecerRecursosDeComprovantes } from '@/src/hooks/useLeituraDisponivel';
import {
  adicionarMembro,
  criarGrupo,
  definirRecursoDoGrupo,
  excluirGrupo,
  getPainelDeGrupos,
  removerMembro,
  type Grupo,
  type Membro,
  type PainelDeGrupos as Painel,
} from '@/src/services/api/admin';
import { cores, raio } from '@/src/theme/tokens';
import { confirmar, notificar } from '@/src/utils/confirmar';

const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

/** Aba "Grupos" da Administração: quem está em cada grupo e o que o grupo pode usar. */
export function PainelDeGrupos() {
  const [painel, setPainel] = useState<Painel | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [abertoId, setAbertoId] = useState<number | null>(null);
  const [novoNome, setNovoNome] = useState('');
  const [criando, setCriando] = useState(false);

  const carregar = useCallback(() => {
    setErro(null);
    getPainelDeGrupos()
      .then(setPainel)
      .catch((e: Error) => setErro(e.message));
  }, []);

  useFocusEffect(carregar);

  /** Faz a mudança e recarrega; devolve se deu certo. */
  async function mudar(fazer: () => Promise<unknown>) {
    try {
      await fazer();
      esquecerRecursosDeComprovantes(); // a própria conta pode ter ganhado ou perdido acesso
      carregar();
      return true;
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
      return false;
    }
  }

  async function criar() {
    if (!novoNome.trim()) return notificar('Atenção', 'Informe o nome do grupo.');
    setCriando(true);
    await mudar(async () => {
      const grupo = await criarGrupo(novoNome.trim());
      setNovoNome('');
      setAbertoId(grupo.id);
    });
    setCriando(false);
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

  const { ambiente_le, configuracao, leituras_no_mes } = painel.leitura;
  // com um grupo só, ele já vem aberto
  const aberto = abertoId ?? (painel.grupos.length === 1 ? painel.grupos[0].id : null);

  return (
    <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
      <View style={styles.cartao}>
        <Text style={styles.numero}>{leituras_no_mes}</Text>
        <Text style={styles.suave}>{leituras_no_mes === 1 ? 'leitura da nota neste mês' : 'leituras da nota neste mês'}</Text>
      </View>
      {!ambiente_le && <Text style={styles.aviso}>Este ambiente não tem o serviço de leitura configurado: ninguém vê o botão "Ler a nota".</Text>}
      {configuracao.todos && <Text style={styles.aviso}>A configuração do servidor libera a leitura para todas as contas, estejam ou não num grupo.</Text>}
      {configuracao.emails.length > 0 && (
        <Text style={styles.aviso}>A configuração do servidor também libera a leitura para: {configuracao.emails.join(', ')}.</Text>
      )}

      <Text style={styles.suave}>Estes grupos valem para o que a pessoa usa no app. Não mudam quem recebe a APK (isso é no Firebase).</Text>

      {painel.grupos.map((g) => (
        <CartaoDoGrupo
          key={g.id}
          grupo={g}
          recursos={painel.recursos}
          aberto={aberto === g.id}
          onAbrir={() => setAbertoId(aberto === g.id ? -1 : g.id)}
          mudar={mudar}
        />
      ))}
      {painel.grupos.length === 0 && <Text style={styles.suave}>Nenhum grupo.</Text>}

      <Text style={styles.titulo}>Novo grupo</Text>
      <TextInput style={styles.campo} value={novoNome} onChangeText={setNovoNome} placeholder="nome do grupo" maxLength={60} onSubmitEditing={criar} />
      <Button label="Criar grupo" variant="outline" loading={criando} onPress={criar} />
    </ScrollView>
  );
}

type CartaoProps = {
  grupo: Grupo;
  recursos: Painel['recursos'];
  aberto: boolean;
  onAbrir: () => void;
  mudar: (fazer: () => Promise<unknown>) => Promise<boolean>;
};

function CartaoDoGrupo({ grupo, recursos, aberto, onAbrir, mudar }: CartaoProps) {
  const [email, setEmail] = useState('');
  const [salvando, setSalvando] = useState(false);
  const total = grupo.membros.length;

  async function incluir() {
    if (!email.trim()) return notificar('Atenção', 'Informe o e-mail.');
    setSalvando(true);
    if (await mudar(() => adicionarMembro(grupo.id, email.trim()))) setEmail('');
    setSalvando(false);
  }

  function pedirRemocao(m: Membro) {
    confirmar({ titulo: 'Remover', mensagem: `Tirar ${m.email} do grupo ${grupo.nome}?`, textoConfirmar: 'Remover' }, () =>
      mudar(() => removerMembro(grupo.id, m.id))
    );
  }

  function pedirExclusao() {
    confirmar(
      { titulo: 'Excluir grupo', mensagem: `Excluir o grupo ${grupo.nome}? Quem está nele perde o que o grupo libera.`, textoConfirmar: 'Excluir' },
      () => mudar(() => excluirGrupo(grupo.id))
    );
  }

  return (
    <View style={styles.grupo}>
      <Pressable onPress={onAbrir} style={styles.cabecalho} accessibilityRole="button" accessibilityState={{ expanded: aberto }}>
        <Text style={styles.nome}>{grupo.nome}</Text>
        <Text style={styles.suave}>{total === 1 ? '1 pessoa' : `${total} pessoas`} {aberto ? '▲' : '▼'}</Text>
      </Pressable>

      {aberto && (
        <View style={styles.corpo}>
          <Text style={styles.titulo}>O que o grupo pode usar</Text>
          {recursos.map((r) => (
            <View key={r.codigo} style={styles.linha}>
              <Text style={styles.info}>{r.nome}</Text>
              <Switch
                value={grupo.recursos.includes(r.codigo)}
                onValueChange={(ligado) => void mudar(() => definirRecursoDoGrupo(grupo.id, r.codigo, ligado))}
                accessibilityLabel={`${r.nome} no grupo ${grupo.nome}`}
              />
            </View>
          ))}

          <Text style={styles.titulo}>Pessoas</Text>
          {grupo.membros.map((m) => (
            <View key={m.id} style={styles.linha}>
              <View style={styles.info}>
                <Text style={styles.email}>{m.email}</Text>
                <Text style={styles.suave}>desde {dia(m.adicionado_em)}{m.adicionado_por ? `, por ${m.adicionado_por}` : ''}</Text>
              </View>
              <Pressable onPress={() => pedirRemocao(m)} hitSlop={10} accessibilityRole="button">
                <Text style={styles.remover}>Remover</Text>
              </Pressable>
            </View>
          ))}
          {total === 0 && <Text style={styles.suave}>Ninguém no grupo.</Text>}

          <TextInput
            style={styles.campo}
            value={email}
            onChangeText={setEmail}
            placeholder="e-mail de login da pessoa"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={incluir}
          />
          <Button label="Incluir no grupo" loading={salvando} onPress={incluir} />
          {grupo.recursos.includes('leitura_nota') && (
            <Text style={styles.suave}>Avise quem entrar: ao tocar em "Ler a nota", a foto é enviada à Microsoft para a leitura.</Text>
          )}

          {grupo.removidos.length > 0 && (
            <>
              <Text style={styles.titulo}>Já saíram</Text>
              {grupo.removidos.map((m) => (
                <Text key={m.id} style={styles.suave}>
                  {m.email}: de {dia(m.adicionado_em)} a {dia(m.removido_em as string)}{m.removido_por ? `, removido por ${m.removido_por}` : ''}
                </Text>
              ))}
            </>
          )}

          <Pressable onPress={pedirExclusao} style={styles.link} accessibilityRole="button">
            <Text style={styles.remover}>Excluir grupo</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  centro:    { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  conteudo:  { padding: 16, gap: 10 },
  cartao:    { backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 16, alignItems: 'center' },
  numero:    { fontSize: 28, fontWeight: '700', color: cores.textoForte },
  grupo:     { borderWidth: 1, borderColor: cores.bordaSuave, borderRadius: raio.md },
  cabecalho: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 14 },
  nome:      { fontSize: 16, fontWeight: '700', color: cores.textoForte, flexShrink: 1 },
  corpo:     { paddingHorizontal: 14, paddingBottom: 14, gap: 10 },
  titulo:    { fontSize: 15, fontWeight: '600', marginTop: 8, color: cores.textoForte },
  linha:     { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 12 },
  info:      { flex: 1 },
  email:     { fontSize: 15, fontWeight: '500' },
  campo:     { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12, fontSize: 15 },
  suave:     { fontSize: 13, color: cores.textoMedio },
  aviso:     { fontSize: 13, color: cores.textoForte, backgroundColor: cores.primariaSuave, borderRadius: raio.md, padding: 12 },
  remover:   { color: '#c62828', fontSize: 14 },
  erro:      { color: '#c62828', textAlign: 'center', padding: 16 },
  link:      { paddingVertical: 10, alignSelf: 'flex-start' },
  azul:      { color: cores.primaria },
});
