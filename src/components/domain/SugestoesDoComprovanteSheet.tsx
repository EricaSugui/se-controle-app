import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NovaDespesa } from '@/src/components/domain/NovaDespesa';
import { Sheet } from '@/src/components/ui/Sheet';
import { useBreakpoint } from '@/src/hooks/useBreakpoint';
import { getSugestoesDoComprovante, ligarComprovante } from '@/src/services/api/comprovantes';
import { notificar } from '@/src/utils/confirmar';
import { preValoresDeNota, textoDaCandidata } from '@/src/utils/comprovantes';
import { cores, raio } from '@/src/theme/tokens';
import type { Comprovante, SugestoesDoComprovante } from '@/src/types';

type Props = {
  visivel: boolean;
  comprovante: Comprovante;
  /** Depois de ligar a uma despesa (existente ou nova). */
  onLigado: () => void;
  onFechar: () => void;
  /** A nota ainda não tem valor: leva para preencher os dados. */
  onPreencherDados: () => void;
};

function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Conciliação (C2): as despesas da casa que combinam com a nota, para ligar
 * em vez de lançar de novo, e a opção de abrir uma despesa nova já com o que a
 * nota diz. Nada é ligado sem a pessoa escolher.
 */
export function SugestoesDoComprovanteSheet({ visivel, comprovante, onLigado, onFechar, onPreencherDados }: Props) {
  const [sugestoes, setSugestoes] = useState<SugestoesDoComprovante | null>(null);
  const [criando, setCriando] = useState(false);
  const [ligando, setLigando] = useState(false);
  const { compacto } = useBreakpoint();

  useEffect(() => {
    if (!visivel) return;
    let ativo = true;
    setSugestoes(null);
    getSugestoesDoComprovante(comprovante.id)
      .then((s) => ativo && setSugestoes(s))
      .catch((e: Error) => {
        if (!ativo) return;
        notificar('Erro', e.message);
        onFechar();
      });
    return () => {
      ativo = false;
    };
    // onFechar fica de fora: quem passa recria a função a cada render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visivel, comprovante.id]);

  async function ligar(compraId: number) {
    setLigando(true);
    try {
      await ligarComprovante(comprovante.id, compraId);
      onLigado();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setLigando(false);
    }
  }

  return (
    <>
      <Sheet visivel={visivel && !criando} titulo="Despesa desta nota" onFechar={onFechar}>
        {sugestoes == null ? (
          <ActivityIndicator style={styles.espaco} />
        ) : sugestoes.motivo_sem_sugestao === 'sem_valor' ? (
          <View style={styles.bloco}>
            <Text style={styles.texto}>
              Para achar a despesa que combina, preencha o valor da nota (e, se puder, a data e o estabelecimento).
            </Text>
            <Pressable style={styles.botao} onPress={onPreencherDados}>
              <Text style={styles.botaoTexto}>Preencher dados da nota</Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView style={styles.rolagem} contentContainerStyle={styles.bloco}>
            {sugestoes.candidatas.length > 0 ? (
              <>
                <Text style={styles.texto}>Parece uma despesa que você já lançou? Ligue, para não lançar duas vezes.</Text>
                {sugestoes.candidatas.map((c) => (
                  <View key={c.id} style={styles.candidata}>
                    <Text style={styles.candidataTexto}>{textoDaCandidata(c)}</Text>
                    <Pressable onPress={() => ligar(c.id)} disabled={ligando} accessibilityRole="link">
                      <Text style={styles.link}>Ligar a esta despesa</Text>
                    </Pressable>
                  </View>
                ))}
              </>
            ) : (
              <Text style={styles.texto}>Nenhuma despesa lançada combina com esta nota (mesmo valor, perto da data).</Text>
            )}

            {sugestoes.preenchimento && (
              <Pressable style={styles.botao} onPress={() => setCriando(true)}>
                <Text style={styles.botaoTexto}>Criar despesa com os dados da nota</Text>
              </Pressable>
            )}
          </ScrollView>
        )}
        {/* Saída à vista: ligar ou criar a despesa não é obrigatório agora. */}
        <Pressable style={styles.depois} onPress={onFechar} accessibilityRole="button">
          <Text style={styles.depoisTexto}>Deixar para depois</Text>
        </Pressable>
      </Sheet>

      {/* A despesa nova é o formulário de sempre, já com o que a nota diz; ao
          salvar, o comprovante é ligado a ela. No desktop abre em painel
          lateral (como a edição nas listas); no celular, em tela cheia. */}
      <Modal
        visible={visivel && criando && sugestoes?.preenchimento != null}
        transparent={!compacto}
        animationType={compacto ? 'slide' : 'fade'}
        onRequestClose={() => setCriando(false)}
      >
        {!compacto && <Pressable style={styles.fundo} onPress={() => setCriando(false)} accessibilityLabel="Fechar" />}
        <View style={compacto ? styles.tela : styles.painel}>
          <View style={compacto ? styles.cabecalho : styles.painelCabecalho}>
            <Text style={compacto ? styles.cabecalhoTitulo : styles.painelTitulo}>Nova despesa</Text>
            <Pressable onPress={() => setCriando(false)} accessibilityLabel="Fechar" style={styles.fechar}>
              <Text style={styles.fecharTexto}>✕</Text>
            </Pressable>
          </View>
          {sugestoes?.preenchimento && (
            <NovaDespesa
              preValores={preValoresDeNota(sugestoes.preenchimento, comprovante.casa_id, hojeISO())}
              aoSalvar={async (compra) => {
                await ligar(compra.id);
                setCriando(false);
              }}
            />
          )}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  espaco:         { marginVertical: 24 },
  bloco:          { gap: 12, paddingBottom: 8 },
  texto:          { fontSize: 14, color: cores.textoMedio },
  rolagem:        { flexShrink: 1 },
  depois:         { padding: 12, alignItems: 'center' },
  depoisTexto:    { fontSize: 15, fontWeight: '600', color: cores.primaria },
  candidata:      { backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 12, gap: 8 },
  candidataTexto: { fontSize: 14, color: cores.textoForte },
  link:           { fontSize: 14, color: cores.primaria, fontWeight: '600' },
  botao:          { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center' },
  botaoTexto:     { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
  fundo:          { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: cores.overlay },
  painel:         { position: 'absolute', top: 0, right: 0, bottom: 0, width: 420, backgroundColor: cores.fundo, borderLeftWidth: 1, borderLeftColor: cores.bordaSuave },
  painelCabecalho:{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 4 },
  painelTitulo:   { fontSize: 15, fontWeight: '600' },
  tela:           { flex: 1, backgroundColor: cores.fundo },
  cabecalho:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: cores.bordaSuave },
  cabecalhoTitulo:{ fontSize: 18, fontWeight: '600' },
  fechar:         { padding: 6 },
  fecharTexto:    { fontSize: 18, color: cores.textoSuave },
});
