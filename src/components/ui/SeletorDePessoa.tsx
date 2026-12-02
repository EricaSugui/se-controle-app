import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AvatarDePessoa } from '@/src/components/ui/AvatarDePessoa';
import { Sheet } from '@/src/components/ui/Sheet';
import { useBreakpoint } from '@/src/hooks/useBreakpoint';
import { cores, raio } from '@/src/theme/tokens';

// Até quantas pessoas ficam como botões com avatar (um toque só); acima disso vira
// campo com lista, no estilo do seletor de categorias.
export const MAX_AVATARES_NO_COMPUTADOR = 4;
export const MAX_AVATARES_NO_CELULAR = 3;

type Props = {
  pessoas: { id: number; nome: string }[];
  valor: number | null;
  onChange: (pessoaId: number | null) => void;
  /** Título da janela de escolha. */
  titulo: string;
  /** Texto pequeno antes do valor, dentro do campo (só na versão em lista). */
  rotulo?: string;
  /** Acrescenta uma opção sem pessoa (id null), ex.: "Nenhuma" ou "Todas". */
  opcaoSemPessoa?: string;
};

type Item = { id: number | null; nome: string; icone?: string };

/** "A casa" ganha uma casinha; "Todas", duas pessoas; o resto ("Nenhuma"), um traço. */
export function iconeDaOpcaoSemPessoa(texto: string): string {
  const t = texto.toLowerCase();
  if (t.startsWith('a casa')) return 'home';
  if (t.startsWith('tod')) return 'account-multiple';
  return 'minus-circle-outline';
}

/**
 * Escolha de pessoa. Até 3 (celular) ou 4 (computador) opções: botões sem borda com o
 * avatar redondo (a inicial, uma cor para cada pessoa) e o nome embaixo. Acima disso:
 * um campo com o avatar e o nome da pessoa atual; o toque abre a lista em grade, como
 * a das categorias.
 */
export function SeletorDePessoa({ pessoas, valor, onChange, titulo, rotulo, opcaoSemPessoa }: Props) {
  const { compacto } = useBreakpoint();
  const { width } = useWindowDimensions();
  const [aberto, setAberto] = useState(false);

  const itens: Item[] = [
    ...(opcaoSemPessoa
      ? [{ id: null, nome: opcaoSemPessoa, icone: iconeDaOpcaoSemPessoa(opcaoSemPessoa) }]
      : []),
    ...pessoas.map((p) => ({ id: p.id, nome: p.nome })),
  ];
  const atual = itens.find((i) => i.id === valor);
  const max = compacto ? MAX_AVATARES_NO_CELULAR : MAX_AVATARES_NO_COMPUTADOR;

  if (itens.length <= max) {
    return (
      <View style={styles.linha}>
        {itens.map((i) => {
          const ativo = i.id === valor;
          return (
            <Pressable key={String(i.id)} style={styles.botao} onPress={() => onChange(i.id)} accessibilityRole="button" accessibilityState={{ selected: ativo }}>
              <AvatarDePessoa id={i.id} nome={i.nome} selecionado={ativo} icone={i.icone} />
              <Text style={[styles.nome, ativo && styles.nomeAtivo]} numberOfLines={1}>{i.nome}</Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  const colunas = width < 360 ? 2 : 3;
  return (
    <>
      <Pressable style={[styles.campo, !compacto && styles.campoLargo]} onPress={() => setAberto(true)} accessibilityRole="button" accessibilityLabel={titulo}>
        {rotulo ? <Text style={styles.rotulo}>{rotulo}</Text> : null}
        <AvatarDePessoa id={atual?.id ?? null} nome={atual?.nome ?? '?'} tamanho={28} icone={atual?.icone} />
        <Text style={styles.valor} numberOfLines={1}>{atual ? atual.nome : 'Escolher'}</Text>
        <MaterialCommunityIcons name="chevron-down" size={20} color={cores.textoSuave} />
      </Pressable>

      <Sheet visivel={aberto} titulo={titulo} onFechar={() => setAberto(false)}>
        <ScrollView contentContainerStyle={styles.grade}>
          {itens.map((i) => {
            const ativo = i.id === valor;
            return (
              <Pressable
                key={String(i.id)}
                style={[styles.item, { width: colunas === 2 ? '46%' : '30%' }]}
                onPress={() => {
                  setAberto(false);
                  onChange(i.id);
                }}
              >
                <AvatarDePessoa id={i.id} nome={i.nome} tamanho={48} selecionado={ativo} icone={i.icone} />
                <Text style={[styles.itemNome, ativo && styles.nomeAtivo]} numberOfLines={2}>{i.nome}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  linha:       { flexDirection: 'row', flexWrap: 'wrap', gap: 20 },
  botao:       { alignItems: 'center', gap: 6, minWidth: 64, maxWidth: 96 },
  nome:        { fontSize: 12, color: cores.textoMedio, textAlign: 'center' },
  nomeAtivo:   { color: cores.primaria, fontWeight: '700' },

  campo:       { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: cores.fundo },
  campoLargo:  { alignSelf: 'flex-start', minWidth: 320, maxWidth: 480 },
  rotulo:      { fontSize: 12, color: cores.textoSuave },
  valor:       { flex: 1, fontSize: 16, color: cores.texto },

  grade:       { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingBottom: 8 },
  item:        { minHeight: 44, alignItems: 'center', gap: 6 },
  itemNome:    { fontSize: 12, color: cores.textoMedio, textAlign: 'center' },
});
