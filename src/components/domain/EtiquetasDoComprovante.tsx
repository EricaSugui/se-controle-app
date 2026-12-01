import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { definirEtiquetasDoComprovante, getEtiquetasUsadas } from '@/src/services/api/comprovantes';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { avisoDePastas, erroDaEtiqueta, jaViuOAvisoDeEtiquetas, marcarAvisoDeEtiquetasVisto, MAX_ETIQUETAS, MAX_TAMANHO_ETIQUETA, sugestoesDeEtiqueta } from '@/src/utils/etiquetas';
import { cores, raio } from '@/src/theme/tokens';
import type { Comprovante } from '@/src/types';

type Props = {
  comprovante: Comprovante;
  /** Depois de mudar as etiquetas: recarregar a lista. */
  aoMudar: () => void;
};

/**
 * Etiquetas de um comprovante: palavras livres para separar as notas (ex.:
 * "Dedutível", "Médico"). Quem enviou edita; os outros só veem. Sugere as
 * etiquetas que a pessoa já usou. Com mais de uma, avisa que o arquivo irá para
 * mais de uma pasta no pacote (sem impedir).
 */
export function EtiquetasDoComprovante({ comprovante: c, aoMudar }: Props) {
  const etiquetas = c.etiquetas ?? [];
  const [usadas, setUsadas] = useState<{ etiqueta: string; total: number }[]>([]);
  const [digitado, setDigitado] = useState('');
  const [salvando, setSalvando] = useState(false);
  const pode = c.sou_dono;

  useEffect(() => {
    if (!c.sou_dono) return;
    getEtiquetasUsadas().then(setUsadas).catch(() => setUsadas([]));
  }, [c.sou_dono, c.etiquetas]);

  async function salvar(novas: string[]) {
    setSalvando(true);
    try {
      await definirEtiquetasDoComprovante(c.id, novas);
      setDigitado('');
      aoMudar();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  function adicionar(texto: string) {
    const erro = erroDaEtiqueta(texto, etiquetas);
    if (erro) {
      if (texto.trim() !== '') notificar('Etiqueta', erro);
      return;
    }
    const novas = [...etiquetas, texto.replace(/\s+/g, ' ').trim()];
    // a segunda etiqueta: na primeira vez, explica e pergunta; depois só o aviso na tela
    if (novas.length === 2 && !jaViuOAvisoDeEtiquetas()) {
      confirmar(
        {
          titulo: 'Mais de uma etiqueta',
          mensagem:
            'Com mais de uma etiqueta, na exportação em pastas esta nota vai para as duas pastas: é o mesmo arquivo, copiado em cada uma. ' +
            'Você decide. Quer manter as duas etiquetas?',
          textoConfirmar: 'Manter as duas',
          destrutivo: false,
        },
        () => {
          marcarAvisoDeEtiquetasVisto();
          salvar(novas);
        }
      );
      return;
    }
    salvar(novas);
  }

  if (!pode && etiquetas.length === 0) return null;

  const sugestoes = pode ? sugestoesDeEtiqueta(usadas, etiquetas, digitado).slice(0, 8) : [];
  const aviso = avisoDePastas(etiquetas);

  return (
    <View style={styles.bloco}>
      {etiquetas.length > 0 && (
        <View style={styles.chips}>
          {etiquetas.map((t) => (
            <View key={t} style={styles.chip}>
              <Text style={styles.chipTexto}>{t}</Text>
              {pode && (
                <Pressable onPress={() => salvar(etiquetas.filter((x) => x !== t))} disabled={salvando} accessibilityLabel={`Tirar a etiqueta ${t}`}>
                  <Text style={styles.chipX}> ✕</Text>
                </Pressable>
              )}
            </View>
          ))}
        </View>
      )}

      {pode && etiquetas.length < MAX_ETIQUETAS && (
        <>
          <View style={styles.linhaCampo}>
            <TextInput
              style={styles.campo}
              value={digitado}
              onChangeText={setDigitado}
              placeholder="Nova etiqueta (ex.: Dedutível)"
              maxLength={MAX_TAMANHO_ETIQUETA}
              onSubmitEditing={() => adicionar(digitado)}
              returnKeyType="done"
              editable={!salvando}
            />
            <Pressable onPress={() => adicionar(digitado)} disabled={salvando || digitado.trim() === ''} accessibilityRole="button">
              <Text style={[styles.adicionar, (salvando || digitado.trim() === '') && styles.desabilitado]}>Adicionar</Text>
            </Pressable>
          </View>
          {sugestoes.length > 0 && (
            <View style={styles.chips}>
              {sugestoes.map((t) => (
                <Pressable key={t} style={styles.sugestao} onPress={() => adicionar(t)} disabled={salvando}>
                  <Text style={styles.sugestaoTexto}>+ {t}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </>
      )}

      {aviso && <Text style={styles.aviso}>{aviso}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:          { gap: 6, marginTop: 2 },
  chips:          { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  chip:           { flexDirection: 'row', alignItems: 'center', backgroundColor: cores.primariaSuave, borderRadius: raio.md, paddingVertical: 3, paddingHorizontal: 9 },
  chipTexto:      { fontSize: 12, color: cores.primaria, fontWeight: '600' },
  chipX:          { fontSize: 12, color: cores.primaria },
  linhaCampo:     { flexDirection: 'row', alignItems: 'center', gap: 10 },
  campo:          { flex: 1, borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 6, paddingHorizontal: 10, fontSize: 13, backgroundColor: cores.fundo },
  adicionar:      { fontSize: 13, color: cores.primaria, fontWeight: '600' },
  desabilitado:   { opacity: 0.4 },
  sugestao:       { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 3, paddingHorizontal: 9 },
  sugestaoTexto:  { fontSize: 12, color: cores.textoMedio },
  aviso:          { fontSize: 12, color: cores.textoSuave },
});
