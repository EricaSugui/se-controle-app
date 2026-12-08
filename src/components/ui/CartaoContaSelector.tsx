import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { CartaoConta, TipoCartaoConta } from '@/src/types';
import { Sheet } from '@/src/components/ui/Sheet';
import { nomeDaMoeda, rotuloMoedaDaConta } from '@/src/utils/moeda';
import { cores, raio } from '@/src/theme/tokens';

// tipo é um enum fixo de 3 valores — ao contrário de categoria, não há
// icone/cor por linha vindos do backend, então o mapeamento é local.
const ICONE_POR_TIPO: Record<TipoCartaoConta, keyof typeof MaterialCommunityIcons.glyphMap> = {
  credito: 'credit-card-outline',
  debito: 'bank-outline',
  aplicacao: 'chart-line',
  dinheiro: 'wallet-outline',
};

const COR_POR_TIPO: Record<TipoCartaoConta, string> = {
  credito: '#5C6BC0',
  debito: '#42A5F5',
  aplicacao: '#66BB6A',
  dinheiro: '#8D6E63',
};

const LABEL_TIPO: Record<TipoCartaoConta, string> = {
  credito: 'Crédito',
  debito: 'Débito',
  aplicacao: 'Aplicação',
  dinheiro: 'Dinheiro',
};

type Props = {
  contas: CartaoConta[];
  contaSelecionadaId: number | null;
  onSelect: (contaId: number | null) => void;
  nenhumLabel?: string;
  // moeda da casa: sem conta nela, o aviso diz o que fazer
  moeda?: string;
};

export function CartaoContaSelector({ contas, contaSelecionadaId, onSelect, nenhumLabel = 'Nenhum', moeda }: Props) {
  const [aberto, setAberto] = useState(false);

  const contaSelecionada = contas.find((c) => c.id === contaSelecionadaId);
  const icone = contaSelecionada ? ICONE_POR_TIPO[contaSelecionada.tipo] : 'circle-off-outline';
  const cor = contaSelecionada ? COR_POR_TIPO[contaSelecionada.tipo] : '#9E9E9E';
  const label = contaSelecionada?.nome ?? nenhumLabel;

  function selecionar(id: number | null) {
    onSelect(id);
    setAberto(false);
  }

  return (
    <>
      <Pressable style={styles.chip} onPress={() => setAberto(true)}>
        <View style={[styles.circulo, { backgroundColor: cor }]}>
          <MaterialCommunityIcons name={icone} size={18} color={cores.textoInverso} />
        </View>
        <Text style={styles.chipTexto} numberOfLines={1}>{label}</Text>
        <MaterialCommunityIcons name="chevron-down" size={20} color={cores.textoSuave} />
      </Pressable>

      <Sheet visivel={aberto} titulo="Cartão/conta" onFechar={() => setAberto(false)}>
        <ScrollView contentContainerStyle={styles.lista}>
          <Pressable style={styles.item} onPress={() => selecionar(null)}>
            <View style={[styles.itemCirculo, { backgroundColor: '#9E9E9E' }]}>
              <MaterialCommunityIcons name="circle-off-outline" size={22} color={cores.textoInverso} />
            </View>
            <Text style={[styles.itemTexto, contaSelecionadaId === null && styles.itemTextoSelecionado]}>
              {nenhumLabel}
            </Text>
          </Pressable>

          {contas.length === 0 && moeda && moeda !== 'BRL' && (
            <Text style={styles.itemSubtexto}>
              Nenhuma conta em {nomeDaMoeda(moeda)}. Cadastre uma em Mais → Cartões e contas.
            </Text>
          )}

          {contas.map((conta) => {
            const selecionado = conta.id === contaSelecionadaId;
            return (
              <Pressable key={conta.id} style={styles.item} onPress={() => selecionar(conta.id)}>
                <View style={[styles.itemCirculo, { backgroundColor: COR_POR_TIPO[conta.tipo] }]}>
                  <MaterialCommunityIcons name={ICONE_POR_TIPO[conta.tipo]} size={22} color={cores.textoInverso} />
                </View>
                <View style={styles.itemTextos}>
                  <Text style={[styles.itemTexto, selecionado && styles.itemTextoSelecionado]}>
                    {conta.nome}
                  </Text>
                  <Text style={styles.itemSubtexto}>{LABEL_TIPO[conta.tipo]}{rotuloMoedaDaConta(conta) ? ` · ${rotuloMoedaDaConta(conta)}` : ''}</Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: raio.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  circulo:    { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  chipTexto:  { flex: 1, fontSize: 16, color: cores.texto },

  lista: { gap: 4, paddingBottom: 8 },
  item:                    { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingVertical: 6 },
  itemCirculo:             { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  itemTextos:              { flex: 1 },
  itemTexto:               { fontSize: 15, color: cores.textoForte },
  itemTextoSelecionado:    { color: cores.primaria, fontWeight: '700' },
  itemSubtexto:            { fontSize: 12, color: cores.textoSuave },
});
