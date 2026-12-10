import { Link, router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/src/context/AuthContext';
import { comprovantesAtivos, jornadaFiscalAtiva } from '@/src/utils/recursos';

export default function MaisScreen() {
  const { user, signOut } = useAuth();

  function irParaLogin() {
    signOut();
    router.replace('/(auth)/login');
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Mais</Text>
      <Link href="/(app)/mais/ajuda">Ajuda e como usar</Link>
      <Link href="/(app)/mais/metas">Metas</Link>
      <Link href={'/(app)/mais/dividas' as Href}>Dívidas</Link>
      <Link href="/(app)/mais/cartoes-contas">Cartões e contas</Link>
      {/* cast: os tipos de rota gerados listam esta pasta como .../importar-extrato/index */}
      <Link href={'/(app)/mais/importar-extrato' as Href}>Importar extrato</Link>
      <Link href={'/(app)/mais/repasses' as Href}>Repasses</Link>
      {/* cast: os tipos de rota gerados listam esta pasta como .../comprovantes/index */}
      {comprovantesAtivos && <Link href={'/(app)/mais/comprovantes' as Href}>Comprovantes</Link>}
      {comprovantesAtivos && <Link href={'/(app)/mais/comprovantes/meus' as Href}>Meus comprovantes</Link>}
      {/* cast: os tipos de rota gerados listam esta pasta como .../imposto-de-renda/index */}
      {jornadaFiscalAtiva && <Link href={'/(app)/mais/imposto-de-renda' as Href}>Imposto de renda</Link>}
      <Link href="/(app)/mais/despesas-fixas">Despesas fixas</Link>
      <Link href="/(app)/mais/receitas-fixas">Receitas fixas</Link>
      <Link href="/(app)/mais/relatorios">Relatórios</Link>
      <Link href="/(app)/mais/casas">Gerenciar casas</Link>
      <Link href="/(app)/mais/convidar">Convidar amigos</Link>
      <Link href="/(app)/mais/perfil">Perfil</Link>
      {user?.admin_sistema && <Link href="/(app)/mais/administracao">Administração</Link>}

      {/* Escape hatch: útil se a sessão travar (ex.: token perdido no web)
          e as telas pararem de responder por causa dos erros de API. */}
      <Pressable onPress={irParaLogin}>
        <Text style={styles.linkLogin}>Voltar para o login</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  title: { fontSize: 20, fontWeight: 'bold' },
  linkLogin: { color: '#c62828', fontSize: 14, marginTop: 8 },
});
