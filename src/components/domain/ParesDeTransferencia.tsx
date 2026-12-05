import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { dataReal, tituloDoMovimento } from '@/src/utils/importacaoExtrato';
import { paresDaImportacao, tituloDoPar, type ParParaConfirmar } from '@/src/utils/transferencia';
import { cores, raio } from '@/src/theme/tokens';
import type { MovimentoRevisao } from '@/src/types';

type Props = {
  movimentos: MovimentoRevisao[];
  onConfirmar: (pares: ParParaConfirmar[]) => Promise<void>;
  /** Abre a linha, para conferir antes ou escolher entre mais de um par. */
  onAbrir: (movimentoId: number) => void;
};

// Os pares que o Tenência achou entre este extrato e os outros já importados:
// confirmar vários de uma vez. Transferência vem marcada; repasse, não.
export function ParesDeTransferencia({ movimentos, onConfirmar, onAbrir }: Props) {
  const { transferencias, repasses, aEscolher } = paresDaImportacao(movimentos);
  const [marcas, setMarcas] = useState<Record<number, boolean>>({});
  const [gravando, setGravando] = useState(false);

  if (transferencias.length + repasses.length + aEscolher.length === 0) return null;

  const marcado = (p: ParParaConfirmar) => marcas[p.movimento.id] ?? !p.par.repasse;
  const escolhidos = [...transferencias, ...repasses].filter(marcado);

  async function confirmar() {
    setGravando(true);
    try {
      await onConfirmar(escolhidos);
      setMarcas({});
    } finally {
      setGravando(false);
    }
  }

  const item = (p: ParParaConfirmar) => (
    <View key={p.movimento.id} style={styles.item}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: marcado(p) }}
        style={[styles.caixa, marcado(p) && styles.caixaMarcada]}
        onPress={() => setMarcas({ ...marcas, [p.movimento.id]: !marcado(p) })}
        disabled={gravando}
      >
        <Text style={styles.visto}>{marcado(p) ? '✓' : ''}</Text>
      </Pressable>
      <Pressable style={{ flex: 1 }} onPress={() => onAbrir(p.movimento.id)}>
        <Text style={styles.itemTitulo}>
          {formatCurrency(p.movimento.valor)} · {tituloDoPar(p.movimento, p.par)}
        </Text>
        <Text style={styles.detalhe} numberOfLines={2}>
          Aqui: {formatDate(dataReal(p.movimento))} {tituloDoMovimento(p.movimento)}
        </Text>
        <Text style={styles.detalhe} numberOfLines={2}>
          Lá: {formatDate(p.par.data)} {p.par.titulo}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <View style={styles.quadro}>
      <Text style={styles.titulo}>Pares encontrados em outros extratos</Text>
      {transferencias.length > 0 && (
        <>
          <Text style={styles.grupo}>Transferências entre contas da mesma pessoa</Text>
          {transferencias.map(item)}
        </>
      )}
      {repasses.length > 0 && (
        <>
          <Text style={styles.grupo}>Repasses entre pessoas (marque os que quer confirmar)</Text>
          {repasses.map(item)}
        </>
      )}
      {transferencias.length + repasses.length > 0 && (
        <Pressable
          style={[styles.botao, (escolhidos.length === 0 || gravando) && styles.botaoInativo]}
          onPress={confirmar}
          disabled={escolhidos.length === 0 || gravando}
        >
          {gravando ? (
            <ActivityIndicator color={cores.fundo} />
          ) : (
            <Text style={styles.botaoTexto}>
              {escolhidos.length === 0 ? 'Nenhum marcado' : `Confirmar ${escolhidos.length} ${escolhidos.length === 1 ? 'par' : 'pares'}`}
            </Text>
          )}
        </Pressable>
      )}
      {aEscolher.length > 0 && (
        <>
          <Text style={styles.grupo}>Com mais de um par possível: escolha na linha</Text>
          {aEscolher.map((m) => (
            <Pressable key={m.id} onPress={() => onAbrir(m.id)}>
              <Text style={styles.link}>
                {formatDate(dataReal(m))} · {formatCurrency(m.valor)} · {tituloDoMovimento(m)}
              </Text>
            </Pressable>
          ))}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  quadro:       { borderWidth: 1, borderColor: cores.primaria, borderRadius: raio.md, padding: 12, gap: 8, marginTop: 8 },
  titulo:       { fontSize: 15, fontWeight: '600', color: cores.textoForte },
  grupo:        { fontSize: 13, fontWeight: '600', color: cores.textoMedio, marginTop: 4 },
  item:         { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  caixa:        { width: 24, height: 24, borderWidth: 1, borderColor: cores.borda, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  caixaMarcada: { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  visto:        { color: cores.primaria, fontWeight: 'bold' },
  itemTitulo:   { fontSize: 14, fontWeight: '500' },
  detalhe:      { fontSize: 12, color: cores.textoSuave },
  botao:        { backgroundColor: cores.primaria, borderRadius: raio.md, paddingVertical: 12, alignItems: 'center' },
  botaoInativo: { opacity: 0.5 },
  botaoTexto:   { color: cores.fundo, fontWeight: '600' },
  link:         { color: cores.primaria, fontSize: 13, paddingVertical: 4 },
});
