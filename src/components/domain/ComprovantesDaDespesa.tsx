import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { BotoesAnexarComprovante } from '@/src/components/domain/BotoesAnexarComprovante';
import { ComprovanteLinha } from '@/src/components/domain/ComprovanteLinha';
import { Sheet } from '@/src/components/ui/Sheet';
import { useEnvioComprovante } from '@/src/hooks/useEnvioComprovante';
import { ComprovanteRepetidoSheet } from '@/src/components/domain/ComprovanteRepetidoSheet';
import { RecorteDaFoto } from '@/src/components/domain/RecorteDaFoto';
import { getComprovantes, ligarComprovante } from '@/src/services/api/comprovantes';
import { notificar } from '@/src/utils/confirmar';
import { detalheDoComprovante, tituloDoComprovante } from '@/src/utils/comprovantes';
import { cores, raio } from '@/src/theme/tokens';
import type { Comprovante } from '@/src/types';

type Props = {
  compraId: number;
  casaId: number;
};

/**
 * Comprovantes de uma despesa (P3, C1): ver, anexar (arquivo ou foto), ligar
 * um que está na caixa de entrada, tirar da despesa e excluir. Se o ambiente
 * não guarda comprovantes (TCC), a seção some.
 */
export function ComprovantesDaDespesa({ compraId, casaId }: Props) {
  const [lista, setLista] = useState<Comprovante[] | null>(null);
  const [indisponivel, setIndisponivel] = useState(false);
  const [caixa, setCaixa] = useState<Comprovante[] | null>(null);
  const [escolhendo, setEscolhendo] = useState(false);

  const carregar = useCallback(() => {
    getComprovantes({ casaId, compraId })
      .then((l) => {
        setLista(l);
        setIndisponivel(false);
      })
      .catch((e: Error & { status?: number }) => {
        if (e.status === 503) setIndisponivel(true);
        else setLista([]);
      });
  }, [casaId, compraId]);

  useEffect(() => {
    setLista(null);
    carregar();
  }, [carregar]);

  const { enviando, anexar, pergunta, recorte } = useEnvioComprovante(casaId, compraId, carregar);

  async function abrirCaixa() {
    setEscolhendo(true);
    setCaixa(null);
    try {
      setCaixa(await getComprovantes({ casaId, caixa: true }));
    } catch (e: unknown) {
      setEscolhendo(false);
      notificar('Erro', (e as Error).message);
    }
  }

  async function ligar(id: number) {
    try {
      await ligarComprovante(id, compraId);
      setEscolhendo(false);
      carregar();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    }
  }

  async function tirarDaDespesa(id: number) {
    try {
      await ligarComprovante(id, null);
      carregar();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    }
  }

  if (indisponivel) return null;

  return (
    <View style={styles.secao}>
      <Text style={styles.titulo}>Comprovantes</Text>

      {lista == null ? (
        <ActivityIndicator />
      ) : lista.length === 0 ? (
        <Text style={styles.vazio}>Nenhum comprovante nesta despesa.</Text>
      ) : (
        lista.map((c) => (
          <ComprovanteLinha
            key={c.id}
            comprovante={c}
            acaoDeLigacao={c.de_outra_parte ? undefined : { texto: 'Tirar da despesa', aoPressionar: () => tirarDaDespesa(c.id) }}
            aoMudar={carregar}
          />
        ))
      )}

      <BotoesAnexarComprovante casaId={casaId} enviando={enviando} onAnexar={anexar} />
      <RecorteDaFoto pedido={recorte} />
      <ComprovanteRepetidoSheet pergunta={pergunta} />
      <Pressable onPress={abrirCaixa} accessibilityRole="link">
        <Text style={styles.link}>Ligar um comprovante da caixa de entrada</Text>
      </Pressable>

      <Sheet visivel={escolhendo} titulo="Caixa de entrada" onFechar={() => setEscolhendo(false)}>
        {caixa == null ? (
          <ActivityIndicator style={styles.espaco} />
        ) : (
          <FlatList
            data={caixa}
            keyExtractor={(c) => String(c.id)}
            ListEmptyComponent={<Text style={styles.vazio}>Nenhum comprovante esperando uma despesa.</Text>}
            renderItem={({ item }) => (
              <Pressable style={styles.linhaCaixa} onPress={() => ligar(item.id)}>
                <Text style={styles.tituloCaixa} numberOfLines={1}>{tituloDoComprovante(item)}</Text>
                <Text style={styles.detalheCaixa}>{detalheDoComprovante(item)}</Text>
              </Pressable>
            )}
          />
        )}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  secao:        { gap: 10, marginTop: 16 },
  titulo:       { fontSize: 14, fontWeight: '600', color: cores.textoMedio, textTransform: 'uppercase', letterSpacing: 0.5 },
  vazio:        { fontSize: 13, color: cores.textoSuave },
  link:         { fontSize: 14, color: cores.primaria, fontWeight: '600' },
  espaco:       { marginVertical: 24 },
  linhaCaixa:   { padding: 12, borderRadius: raio.md, borderBottomWidth: 1, borderBottomColor: cores.bordaSuave },
  tituloCaixa:  { fontSize: 15, color: cores.textoForte },
  detalheCaixa: { fontSize: 12, color: cores.textoSuave, marginTop: 2 },
});
