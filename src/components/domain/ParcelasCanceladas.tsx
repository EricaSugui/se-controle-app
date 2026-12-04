import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Dica } from '@/src/components/ui/Dica';
import { cancelarParcelas, desfazerCancelamentoDeParcelas } from '@/src/services/api/compras';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { opcoesDeCancelamento, podeCancelarParcelas, textoParcelasCanceladas } from '@/src/utils/estorno';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { cores, raio } from '@/src/theme/tokens';
import type { Compra, Parcela } from '@/src/types';

type Props = {
  compra: Compra;
  parcelas: Parcela[];
  moeda: string;
  onMudou: () => void;
};

const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const QUANDO_USAR = [
  'Use quando as próximas parcelas não vão aparecer na fatura.',
  'Se a loja devolveu o dinheiro como crédito e continua cobrando as parcelas, não cancele: registre um estorno.',
  'Se ela parou de cobrar e também devolveu o que você já pagou, faça os dois: cancele as parcelas e, quando o crédito aparecer, registre o estorno.',
  'Na dúvida, espere a próxima fatura: se a parcela vier, não cancele.',
];

// "A loja parou de cobrar": compra parcelada cancelada. (Se a loja devolve o
// total e segue cobrando, o caso é registrar um estorno.)
export function ParcelasCanceladas({ compra, parcelas, moeda, onMudou }: Props) {
  const [aberto, setAberto] = useState(false);
  const [aPartirDe, setAPartirDe] = useState<number | null>(null);
  const [gravando, setGravando] = useState(false);
  const canceladas = compra.parcelas_canceladas ?? 0;
  const opcoes = opcoesDeCancelamento(parcelas, hoje());

  function desfazer() {
    confirmar(
      { titulo: 'Desfazer cancelamento', mensagem: 'As parcelas voltam para a despesa.', textoConfirmar: 'Desfazer', destrutivo: false },
      () => {
        desfazerCancelamentoDeParcelas(compra.id)
          .then(onMudou)
          .catch((e: Error) => notificar('Erro', e.message));
      }
    );
  }

  async function cancelar() {
    if (aPartirDe == null) return;
    setGravando(true);
    try {
      const feito = await cancelarParcelas(compra.id, { a_partir_de: aPartirDe, data: hoje() });
      setAberto(false);
      if (feito.modo === 'estorno') {
        notificar('Estorno criado', 'A despesa já estava num acerto e não mudou. O estorno anula as parcelas canceladas.');
      }
      onMudou();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setGravando(false);
    }
  }

  if (canceladas > 0) {
    return (
      <View style={styles.bloco}>
        <Text style={styles.ajuda}>{`${textoParcelasCanceladas(canceladas)}: a loja deixou de cobrar.`}</Text>
        {compra.pode_editar && (
          <Pressable onPress={desfazer}>
            <Text style={styles.link}>Desfazer cancelamento</Text>
          </Pressable>
        )}
      </View>
    );
  }

  if (!podeCancelarParcelas(compra) || opcoes.length === 0) return null;

  if (!aberto) {
    return (
      <Pressable
        onPress={() => {
          setAPartirDe(opcoes.find((o) => o.sugerida)?.numero ?? null);
          setAberto(true);
        }}
      >
        <Text style={styles.link}>A loja parou de cobrar parcelas</Text>
      </Pressable>
    );
  }

  const saem = parcelas.filter((p) => aPartirDe != null && p.numero_parcela >= aPartirDe);
  const soma = saem.reduce((total, p) => total + Math.round(Number(p.valor) * 100), 0) / 100;

  return (
    <View style={styles.formulario}>
      <Text style={styles.ajuda}>Use quando as próximas parcelas não vão aparecer na fatura.</Text>
      <Dica rotulo="Cancelar parcelas ou registrar estorno?" titulo="Quando cancelar parcelas" paragrafos={QUANDO_USAR} />
      <Text style={styles.rotulo}>Não será mais cobrada a partir da parcela</Text>
      <View style={styles.opcoes}>
        {opcoes.map((o) => (
          <Pressable key={o.numero} style={[styles.opcao, aPartirDe === o.numero && styles.opcaoAtiva]} onPress={() => setAPartirDe(o.numero)}>
            <Text style={styles.opcaoTexto}>{`${o.numero} · ${formatDate(o.data)}`}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.ajuda}>
        {`${saem.length === 1 ? 'Sai 1 parcela' : `Saem ${saem.length} parcelas`}, ${formatCurrency(soma, moeda)}. `}
        {compra.em_acerto
          ? 'Esta despesa já entrou num acerto, então não muda: nasce um estorno com um valor negativo na fatura ou data de cada uma.'
          : 'Dá para desfazer depois.'}
      </Text>
      <Pressable
        style={[styles.botao, (aPartirDe == null || gravando) && styles.desabilitado]}
        onPress={cancelar}
        disabled={aPartirDe == null || gravando}
      >
        {gravando ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={styles.botaoTexto}>Cancelar essas parcelas</Text>}
      </Pressable>
      <Pressable onPress={() => setAberto(false)}>
        <Text style={styles.link}>Voltar</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:        { gap: 6 },
  formulario:   { gap: 8, borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12 },
  rotulo:       { fontSize: 13, color: cores.textoMedio },
  opcoes:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opcao:        { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 10 },
  opcaoAtiva:   { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  opcaoTexto:   { fontSize: 13, color: cores.textoForte },
  ajuda:        { fontSize: 13, color: cores.textoSuave },
  link:         { color: cores.primaria, fontSize: 14 },
  botao:        { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center' },
  botaoTexto:   { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
  desabilitado: { opacity: 0.5 },
});
