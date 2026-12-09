import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { getCompras, juntarCompras, getPreviaDeJuntar } from '@/src/services/api/compras';
import { Sheet } from '@/src/components/ui/Sheet';
import { ChaveDeEnvio, mensagemDeErroAoSalvar } from '@/src/utils/chaveDeEnvio';
import { notificar } from '@/src/utils/confirmar';
import { ehEstorno } from '@/src/utils/estorno';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { cores, raio } from '@/src/theme/tokens';
import type { Compra, PreviaDeJuntar } from '@/src/types';

type Props = {
  compra: Compra;
  moeda: string;
  /** Depois de juntar: quem usa decide (voltar à lista ou fechar o painel). */
  onJuntado: () => void;
};

// "Juntar com outra despesa": para o que já foi lançado em duas despesas (o que deu no Flash e o resto no
// débito). A despesa aberta é a principal: a outra passa a ter a categoria, a descrição, a data, a competência
// e o rateio dela. A prévia mostra o que vai mudar antes de confirmar.
// Plano: docs/planos/compra-paga-por-dois-meios.md (workspace).
export function JuntarComOutraDespesa({ compra, moeda, onJuntado }: Props) {
  const [aberto, setAberto] = useState(false);
  const [lista, setLista] = useState<Compra[] | null>(null);
  const [busca, setBusca] = useState('');
  const [escolhida, setEscolhida] = useState<Compra | null>(null);
  const [previa, setPrevia] = useState<PreviaDeJuntar | null>(null);
  const [recusa, setRecusa] = useState<string | null>(null);
  const [juntando, setJuntando] = useState(false);
  const chave = useRef(new ChaveDeEnvio()).current;

  useEffect(() => {
    if (!aberto || lista) return;
    getCompras(compra.competencia)
      .then((l) => setLista(l.filter((c) => c.id !== compra.id && c.casa_id === compra.casa_id && !c.grupo_id && !ehEstorno(c))))
      .catch(() => setLista([]));
  }, [aberto, lista, compra.competencia, compra.id, compra.casa_id]);

  function fechar() {
    setAberto(false);
    setEscolhida(null);
    setPrevia(null);
    setRecusa(null);
  }

  async function escolher(c: Compra) {
    setEscolhida(c);
    setPrevia(null);
    setRecusa(null);
    try {
      setPrevia(await getPreviaDeJuntar([compra.id, c.id], compra.id));
    } catch (e: unknown) {
      setRecusa((e as Error).message);
    }
  }

  async function juntar() {
    if (!escolhida) return;
    setJuntando(true);
    try {
      const corpo = { compra_ids: [compra.id, escolhida.id], principal_id: compra.id };
      await juntarCompras(corpo, chave.obter(corpo));
      chave.renovar();
      fechar();
      onJuntado();
    } catch (e: unknown) {
      notificar('Não deu para juntar', mensagemDeErroAoSalvar(e));
    } finally {
      setJuntando(false);
    }
  }

  const filtradas = (lista ?? []).filter((c) => {
    const t = busca.trim().toLowerCase();
    return !t || (c.descricao ?? '').toLowerCase().includes(t) || (c.cartao_conta_nome ?? '').toLowerCase().includes(t);
  });

  return (
    <View style={styles.secao}>
      <Text style={styles.titulo}>Pago por mais de um meio?</Text>
      <Text style={styles.ajuda}>Se a mesma compra foi lançada em duas despesas, junte-as: viram uma compra só, com um meio de pagamento em cada parte.</Text>
      <Pressable onPress={() => setAberto(true)} accessibilityRole="button">
        <Text style={styles.link}>Juntar com outra despesa</Text>
      </Pressable>

      <Sheet visivel={aberto} titulo="Juntar com outra despesa" onFechar={fechar}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.conteudo}>
          {!escolhida ? (
            <>
              <Text style={styles.ajuda}>Qual é a outra parte da compra? Aparecem as despesas da mesma casa e competência ({compra.competencia}).</Text>
              <TextInput style={styles.input} value={busca} onChangeText={setBusca} placeholder="Buscar pela descrição ou conta" />
              {lista == null && <ActivityIndicator />}
              {lista != null && filtradas.length === 0 && <Text style={styles.ajuda}>Nenhuma despesa encontrada.</Text>}
              {filtradas.map((c) => (
                <Pressable key={c.id} style={styles.opcao} onPress={() => escolher(c)}>
                  <Text style={styles.opcaoTitulo}>{c.descricao || c.categoria_nome || 'Despesa'}</Text>
                  <Text style={styles.detalhe}>
                    {formatCurrency((c.valor_total ?? c.valor_parcela * c.total_parcelas), moeda)} · {formatDate(c.data)}
                    {c.cartao_conta_nome ? ` · ${c.cartao_conta_nome}` : ''}
                  </Text>
                </Pressable>
              ))}
            </>
          ) : (
            <>
              <Text style={styles.opcaoTitulo}>{escolhida.descricao || escolhida.categoria_nome || 'Despesa'}</Text>
              {recusa ? (
                <Text style={styles.erro}>{recusa}</Text>
              ) : previa == null ? (
                <ActivityIndicator />
              ) : (
                <>
                  {previa.mudancas.length === 0 ? (
                    <Text style={styles.ajuda}>As duas já têm os mesmos dados. É só ligar.</Text>
                  ) : (
                    <>
                      <Text style={styles.ajuda}>Esta despesa manda. Na outra, vai mudar:</Text>
                      {previa.mudancas.map((m, i) => (
                        <Text key={i} style={styles.detalhe}>
                          {m.rotulo}: {m.de} → {m.para}
                        </Text>
                      ))}
                    </>
                  )}
                  <Pressable style={[styles.botao, juntando && styles.botaoDesabilitado]} onPress={juntar} disabled={juntando}>
                    {juntando ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={styles.botaoTexto}>Juntar</Text>}
                  </Pressable>
                </>
              )}
              <Pressable onPress={() => { setEscolhida(null); setPrevia(null); setRecusa(null); }}>
                <Text style={styles.link}>‹ Escolher outra</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  secao:             { gap: 6, marginTop: 8 },
  titulo:            { fontSize: 14, fontWeight: '600', color: cores.textoMedio },
  ajuda:             { fontSize: 13, color: cores.textoSuave },
  link:              { color: cores.primaria, fontSize: 14 },
  conteudo:          { gap: 10, padding: 16 },
  input:             { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12, fontSize: 15 },
  opcao:             { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12 },
  opcaoTitulo:       { fontSize: 14, fontWeight: '600' },
  detalhe:           { fontSize: 13, color: cores.textoMedio },
  erro:              { fontSize: 13, color: cores.negativo },
  botao:             { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center' },
  botaoDesabilitado: { opacity: 0.5 },
  botaoTexto:        { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
});
