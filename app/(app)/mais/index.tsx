import { useState, type ComponentProps } from 'react';
import { router, type Href } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/src/context/AuthContext';
import { useBreakpoint } from '@/src/hooks/useBreakpoint';
import { useHover } from '@/src/hooks/useHover';
import { comprovantesAtivos, jornadaFiscalAtiva } from '@/src/utils/recursos';
import { cores, raio } from '@/src/theme/tokens';

type Icone = ComponentProps<typeof MaterialCommunityIcons>['name'];
type Item = { nome: string; descricao: string; icone: Icone; href: Href; visivel?: boolean };
type Grupo = { titulo: string; itens: Item[] };

// Mais: as áreas do app em cards, por grupo. Celular: 2 por linha, ícone e
// nome; telas maiores: 3 ou 4 por linha, com uma linha dizendo para que serve
// (quem usa nem sempre sabe o que é "Repasses" ou "Receitas fixas").
// cast nos href: os tipos de rota gerados listam pastas como .../index
function grupos(adminSistema: boolean): Grupo[] {
  return [
    {
      titulo: 'Planejamento',
      itens: [
        { nome: 'Despesas fixas', descricao: 'Contas que se repetem: aluguel, luz, escola', icone: 'calendar-sync', href: '/(app)/mais/despesas-fixas' },
        { nome: 'Receitas fixas', descricao: 'Salário e o que entra todo mês', icone: 'cash-sync', href: '/(app)/mais/receitas-fixas' },
        { nome: 'Metas', descricao: 'Quanto guardar e para quê', icone: 'bullseye-arrow', href: '/(app)/mais/metas' },
        { nome: 'Dívidas', descricao: 'O que falta pagar e os juros', icone: 'hand-coin-outline', href: '/(app)/mais/dividas' as Href },
      ],
    },
    {
      titulo: 'Contas e documentos',
      itens: [
        { nome: 'Cartões e contas', descricao: 'Cartões, contas e faturas', icone: 'credit-card-outline', href: '/(app)/mais/cartoes-contas' },
        { nome: 'Importar extrato', descricao: 'Traga o extrato ou a fatura do banco', icone: 'file-upload-outline', href: '/(app)/mais/importar-extrato' as Href },
        { nome: 'Comprovantes', descricao: 'Notas e recibos guardados', icone: 'receipt-text-outline', href: '/(app)/mais/comprovantes' as Href, visivel: comprovantesAtivos },
        { nome: 'Imposto de renda', descricao: 'O que pode ser dedutível no ano', icone: 'file-document-outline', href: '/(app)/mais/imposto-de-renda' as Href, visivel: jornadaFiscalAtiva },
      ],
    },
    {
      titulo: 'Casa',
      itens: [
        { nome: 'Gerenciar casas', descricao: 'Quem participa e como dividem', icone: 'home-group', href: '/(app)/mais/casas' },
        { nome: 'Repasses', descricao: 'Dinheiro passado entre as pessoas', icone: 'swap-horizontal', href: '/(app)/mais/repasses' as Href },
        { nome: 'Relatórios', descricao: 'Para onde foi o dinheiro e o fechamento do mês', icone: 'chart-box-outline', href: '/(app)/mais/relatorios' },
        { nome: 'Convidar amigos', descricao: 'Chame alguém para usar o Tenência', icone: 'account-plus-outline', href: '/(app)/mais/convidar' },
      ],
    },
    {
      titulo: 'Você',
      itens: [
        { nome: 'Perfil', descricao: 'Seus dados e preferências', icone: 'account-circle-outline', href: '/(app)/mais/perfil' },
        { nome: 'Ajuda', descricao: 'Como usar o Tenência', icone: 'help-circle-outline', href: '/(app)/mais/ajuda' },
        { nome: 'Administração', descricao: 'Só para quem cuida do sistema', icone: 'shield-account-outline', href: '/(app)/mais/administracao', visivel: adminSistema },
      ],
    },
  ];
}

const ESPACO = 12;

export default function MaisScreen() {
  const { user, signOut } = useAuth();
  const { compacto, amplo } = useBreakpoint();
  const colunas = amplo ? 4 : compacto ? 2 : 3;
  // largura real da área (a barra lateral do desktop come parte da janela)
  const [largura, setLargura] = useState(0);
  const larguraCard = largura > 0 ? Math.floor((largura - ESPACO * (colunas - 1)) / colunas) : 0;

  function sair() {
    signOut();
    router.replace('/(auth)/login');
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.conteudo} onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
        {grupos(user?.admin_sistema === true).map((g) => {
          const itens = g.itens.filter((i) => i.visivel !== false);
          if (itens.length === 0) return null;
          return (
            <View key={g.titulo} style={styles.grupo}>
              <Text style={styles.grupoTitulo}>{g.titulo}</Text>
              <View style={styles.grade}>
                {larguraCard > 0 && itens.map((i) => (
                  <Card key={i.nome} item={i} largura={larguraCard} comDescricao={!compacto} />
                ))}
              </View>
            </View>
          );
        })}

        {/* Também serve de saída se a sessão travar (ex.: token perdido no web)
            e as telas pararem de responder por causa dos erros de API. */}
        <Pressable onPress={sair} style={styles.sair} accessibilityRole="button">
          <MaterialCommunityIcons name="logout" size={18} color={cores.textoSuave} />
          <Text style={styles.sairTexto}>Sair</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function Card({ item, largura, comDescricao }: { item: Item; largura: number; comDescricao: boolean }) {
  const { hover, hoverProps } = useHover();
  return (
    <Pressable
      {...hoverProps}
      onPress={() => router.push(item.href)}
      accessibilityRole="link"
      accessibilityLabel={item.nome}
      style={({ pressed }) => [
        styles.card,
        comDescricao ? styles.cardLargo : styles.cardCompacto,
        { width: largura },
        (hover || pressed) && styles.cardAtivo,
      ]}
    >
      <MaterialCommunityIcons name={item.icone} size={comDescricao ? 26 : 28} color={cores.primaria} />
      <Text style={[styles.nome, !comDescricao && styles.nomeCompacto]} numberOfLines={2}>{item.nome}</Text>
      {comDescricao && <Text style={styles.descricao} numberOfLines={2}>{item.descricao}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container:    { padding: 16, paddingBottom: 32 },
  conteudo:     { width: '100%', maxWidth: 1000, alignSelf: 'center', gap: 20 },

  grupo:        { gap: 8 },
  grupoTitulo:  { fontSize: 13, fontWeight: '600', color: cores.textoSuave, textTransform: 'uppercase', letterSpacing: 0.5 },
  grade:        { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACO },

  card:         { backgroundColor: cores.fundo, borderWidth: 1, borderColor: cores.bordaSuave, borderRadius: raio.lg },
  cardCompacto: { alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 6, minHeight: 96 },
  cardLargo:    { gap: 6, padding: 16, minHeight: 120 },
  cardAtivo:    { backgroundColor: cores.fundoHover, borderColor: cores.primaria },
  nome:         { fontSize: 15, fontWeight: '600', color: cores.textoForte },
  nomeCompacto: { fontSize: 13, textAlign: 'center' },
  descricao:    { fontSize: 12, color: cores.textoSuave },

  sair:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, marginTop: 4 },
  sairTexto:    { fontSize: 14, color: cores.textoSuave },
});
