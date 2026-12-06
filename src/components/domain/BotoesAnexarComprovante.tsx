import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useEnvioDisponivel } from '@/src/hooks/useLeituraDisponivel';
import { getPreferenciaDeComprovantes } from '@/src/services/api/comprovantes';
import { textoDoEnvio } from '@/src/utils/comprovantes';
import { cores, raio } from '@/src/theme/tokens';

type Props = {
  casaId: number | null;
  enviando: boolean;
  onAnexar: (capturar: boolean) => void;
};

/**
 * "Anexar arquivo" e "Tirar foto", na web e no app, com o que a pessoa precisa
 * saber antes de enviar. Quem não está num grupo com o envio vê só o aviso.
 */
export function BotoesAnexarComprovante({ casaId, enviando, onAnexar }: Props) {
  const liberado = useEnvioDisponivel();
  const [visibilidade, setVisibilidade] = useState<'privado' | 'casa'>('privado');

  useEffect(() => {
    if (casaId == null) return;
    let ativo = true;
    getPreferenciaDeComprovantes(casaId)
      .then((p) => ativo && setVisibilidade(p.visibilidade_padrao))
      .catch(() => ativo && setVisibilidade('privado'));
    return () => {
      ativo = false;
    };
  }, [casaId]);

  if (liberado === null) return null;
  if (!liberado) return <Text style={styles.aviso}>O envio de comprovantes ainda não está liberado para a sua conta.</Text>;

  return (
    <View style={styles.bloco}>
      <View style={styles.linha}>
        <Pressable style={[styles.botao, enviando && styles.desabilitado]} onPress={() => onAnexar(false)} disabled={enviando}>
          {enviando ? <ActivityIndicator size="small" color={cores.primaria} /> : <Text style={styles.texto}>Anexar arquivo</Text>}
        </Pressable>
        <Pressable style={[styles.botao, enviando && styles.desabilitado]} onPress={() => onAnexar(true)} disabled={enviando}>
          <Text style={styles.texto}>Tirar foto</Text>
        </Pressable>
      </View>
      <Text style={styles.aviso}>{textoDoEnvio(visibilidade)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:        { gap: 6 },
  linha:        { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  botao:        { borderWidth: 1, borderColor: cores.primaria, borderRadius: raio.md, paddingVertical: 10, paddingHorizontal: 16, minWidth: 130, alignItems: 'center' },
  desabilitado: { opacity: 0.5 },
  texto:        { color: cores.primaria, fontWeight: '600', fontSize: 14 },
  aviso:        { fontSize: 12, color: cores.textoSuave },
});
