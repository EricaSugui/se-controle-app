import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ComprovanteItem } from '@/src/components/domain/ComprovanteItem';
import { Sheet } from '@/src/components/ui/Sheet';
import { useBreakpoint } from '@/src/hooks/useBreakpoint';
import { detalheDoComprovante, ehPdf, tituloDoComprovante } from '@/src/utils/comprovantes';
import { cores } from '@/src/theme/tokens';
import type { Comprovante } from '@/src/types';

type Props = {
  comprovante: Comprovante;
  acaoDeLigacao?: { texto: string; aoPressionar: () => void };
  aoMudar: () => void;
  aoLigar?: (id: number) => void;
  arquivado?: boolean;
};

/**
 * Uma nota na lista. No computador é o cartão completo (ComprovanteItem). No
 * celular é uma linha compacta com a seta ›, como em Despesas e Receitas: o
 * toque abre uma janela com os detalhes e todas as ações.
 */
export function ComprovanteLinha({ comprovante: c, acaoDeLigacao, aoMudar, aoLigar, arquivado = false }: Props) {
  const { compacto } = useBreakpoint();
  const [aberto, setAberto] = useState(false);

  // o "comprovante privado" de outro membro já é uma linha pequena, sem ações
  if (!compacto || c.privado_de_outro) {
    return <ComprovanteItem comprovante={c} acaoDeLigacao={acaoDeLigacao} aoMudar={aoMudar} aoLigar={aoLigar} arquivado={arquivado} />;
  }

  const etiquetas = c.etiquetas ?? [];
  // a ação de ligação abre uma janela da tela (que ficaria por baixo desta): fecha esta antes
  const acaoNaJanela = acaoDeLigacao && {
    texto: acaoDeLigacao.texto,
    aoPressionar: () => {
      setAberto(false);
      acaoDeLigacao.aoPressionar();
    },
  };

  return (
    <>
      <Pressable
        onPress={() => setAberto(true)}
        style={({ pressed }) => [styles.linha, pressed && styles.pressionada]}
        accessibilityRole="button"
        accessibilityHint="Abre os detalhes"
      >
        <Text style={styles.icone}>{ehPdf(c) ? '📄' : '🖼️'}</Text>
        <View style={styles.textos}>
          <Text style={styles.titulo} numberOfLines={1}>{tituloDoComprovante(c)}</Text>
          <Text style={styles.detalhe} numberOfLines={1}>
            {[detalheDoComprovante(c), c.visibilidade === 'casa' ? '👥' : '🔒'].filter(Boolean).join(' · ')}
          </Text>
          {c.leitura_a_conferir && <Text style={[styles.etiquetas, styles.aConferir]}>Leitura a conferir</Text>}
          {etiquetas.length > 0 && (
            <Text style={styles.etiquetas} numberOfLines={1}>{`🏷 ${etiquetas.join(', ')}`}</Text>
          )}
        </View>
        <MaterialCommunityIcons name="chevron-right" size={20} color={cores.textoSuave} />
      </Pressable>

      <Sheet visivel={aberto} titulo={tituloDoComprovante(c)} onFechar={() => setAberto(false)}>
        <ScrollView keyboardShouldPersistTaps="handled">
          <ComprovanteItem comprovante={c} acaoDeLigacao={acaoNaJanela} aoMudar={aoMudar} aoLigar={aoLigar} arquivado={arquivado} />
        </ScrollView>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  linha:       { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: cores.fundoSuave, borderRadius: 8, padding: 12 },
  pressionada: { opacity: 0.7 },
  icone:       { fontSize: 22 },
  textos:      { flex: 1, gap: 2 },
  titulo:      { fontSize: 15, fontWeight: '600', color: cores.textoForte },
  detalhe:     { fontSize: 12, color: cores.textoSuave },
  etiquetas:   { fontSize: 12, color: cores.primaria },
  aConferir: { color: cores.alerta, fontWeight: '600' },
});
