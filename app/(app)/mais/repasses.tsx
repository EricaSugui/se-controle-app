import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { HistoricoDaTransferencia } from '@/src/components/domain/HistoricoDaTransferencia';
import { AvatarDePessoa } from '@/src/components/ui/AvatarDePessoa';
import { confirmarRepasse, contestarRepasse, desfazerRepasse, getRepasses } from '@/src/services/api/repasses';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { cores, raio } from '@/src/theme/tokens';
import type { ListaDeRepasses, Repasse, RepasseParaResponder } from '@/src/types';

// Repasses registrados escolhendo só a pessoa: ela confirma dizendo a conta,
// ou contesta; quem registrou acompanha e pode desfazer.
export default function RepassesScreen() {
  const [lista, setLista] = useState<ListaDeRepasses | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      setLista(await getRepasses());
      setErro(null);
    } catch (e: unknown) {
      setErro((e as Error).message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar])
  );

  async function agir(acao: () => Promise<void>) {
    try {
      await acao();
    } catch (e: unknown) {
      notificar('Não deu certo', (e as Error).message);
    }
    await carregar();
  }

  const desfazer = (r: Repasse) =>
    confirmar(
      {
        titulo: 'Desfazer repasse',
        mensagem: 'O saldo volta ao que era, e a linha do extrato ligada a ele volta para revisão.',
        textoConfirmar: 'Desfazer',
      },
      () => { agir(() => desfazerRepasse(r.id)); }
    );

  if (!lista) {
    return (
      <View style={styles.centro}>
        {erro ? (
          <>
            <Text style={styles.erro}>{erro}</Text>
            <Pressable onPress={carregar}>
              <Text style={styles.link}>Tentar novamente</Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator size="large" />
        )}
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {lista.para_responder.length + lista.aguardando.length === 0 && (
        <Text style={styles.detalhe}>Nenhum repasse esperando confirmação.</Text>
      )}

      {lista.para_responder.length > 0 && <Text style={styles.secao}>Para você confirmar</Text>}
      {lista.para_responder.map((r) => (
        <ParaResponder
          key={r.id}
          repasse={r}
          onConfirmar={(contaId) => agir(() => confirmarRepasse(r.id, contaId))}
          onContestar={(motivo) => agir(() => contestarRepasse(r.id, motivo))}
          onDesfazer={() => desfazer(r)}
        />
      ))}

      {lista.aguardando.length > 0 && <Text style={styles.secao}>Esperando outra pessoa</Text>}
      {lista.aguardando.map((r) => (
        <View key={r.id} style={styles.cartao}>
          <Cabecalho repasse={r} />
          <Text style={styles.detalhe}>Falta {r.esperando_nome} confirmar.</Text>
          <HistoricoDaTransferencia transferenciaId={r.id} />
          {r.posso_desfazer && (
            <Pressable onPress={() => desfazer(r)}>
              <Text style={styles.link}>Desfazer</Text>
            </Pressable>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

function Cabecalho({ repasse: r }: { repasse: Repasse }) {
  return (
    <>
      <Text style={styles.valor}>{formatCurrency(r.valor)}</Text>
      <View style={styles.pessoas}>
        <Pessoa id={r.de_id} nome={r.de_nome} />
        <Text style={styles.titulo}>→</Text>
        <Pessoa id={r.para_id} nome={r.para_nome} />
      </View>
      <Text style={styles.detalhe}>
        {formatDate(r.data)}{r.criada_por_nome ? ` · registrado por ${r.criada_por_nome}` : ''}
      </Text>
      {r.quita_casa_nome && <Text style={styles.detalhe}>Quita o acerto em {r.quita_casa_nome} quando for confirmado.</Text>}
      {r.contestado && <Text style={styles.erro}>Contestado{r.contestacao ? `: "${r.contestacao}"` : ''}</Text>}
    </>
  );
}

function Pessoa({ id, nome }: { id: number; nome: string }) {
  return (
    <View style={styles.pessoa}>
      <AvatarDePessoa id={id} nome={nome} tamanho={28} />
      <Text style={styles.titulo}>{nome}</Text>
    </View>
  );
}

function ParaResponder({
  repasse: r,
  onConfirmar,
  onContestar,
  onDesfazer,
}: {
  repasse: RepasseParaResponder;
  onConfirmar: (contaId: number) => Promise<void>;
  onContestar: (motivo: string | null) => Promise<void>;
  onDesfazer: () => void;
}) {
  const [contaId, setContaId] = useState<number | null>(r.contas.length === 1 ? r.contas[0].id : null);
  const [contestando, setContestando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [gravando, setGravando] = useState(false);

  async function gravar(acao: () => Promise<void>) {
    setGravando(true);
    try {
      await acao();
      setContestando(false);
    } finally {
      setGravando(false);
    }
  }

  const podeConfirmar = contaId != null && !gravando;

  return (
    <View style={styles.cartao}>
      <Cabecalho repasse={r} />
      {r.contas.length === 0 ? (
        <Text style={styles.detalhe}>
          Não há conta de {r.esperando_nome} que você acompanhe. Cadastre em Cartões e contas para confirmar.
        </Text>
      ) : (
        <>
          <Text style={styles.titulo}>
            {r.esperando_envia ? 'De qual conta saiu?' : 'Em qual conta entrou?'}
          </Text>
          <View style={styles.fichas}>
            {r.contas.map((c) => (
              <Pressable key={c.id} style={[styles.ficha, contaId === c.id && styles.ativa]} onPress={() => setContaId(c.id)}>
                <Text style={styles.fichaTexto}>{c.nome}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.detalhe}>
            Se a linha estiver num extrato que você importou, ligá-la na revisão também confirma.
          </Text>
          <Pressable style={[styles.botao, !podeConfirmar && styles.desabilitado]} disabled={!podeConfirmar} onPress={() => gravar(() => onConfirmar(contaId!))}>
            <Text style={styles.botaoTexto}>Confirmar</Text>
          </Pressable>
        </>
      )}

      {contestando ? (
        <>
          <TextInput style={styles.input} value={motivo} onChangeText={setMotivo} placeholder="O que está errado (opcional)" maxLength={300} />
          <Text style={styles.detalhe}>O repasse continua pendente, e quem registrou vê a contestação.</Text>
          <Pressable disabled={gravando} onPress={() => gravar(() => onContestar(motivo.trim() || null))}>
            <Text style={styles.link}>Enviar contestação</Text>
          </Pressable>
          <Pressable onPress={() => setContestando(false)}>
            <Text style={styles.link}>‹ Voltar</Text>
          </Pressable>
        </>
      ) : (
        <Pressable onPress={() => setContestando(true)}>
          <Text style={styles.link}>Não reconheço: contestar</Text>
        </Pressable>
      )}
      <HistoricoDaTransferencia transferenciaId={r.id} />
      {r.posso_desfazer && (
        <Pressable onPress={onDesfazer}>
          <Text style={styles.link}>Desfazer</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:    { padding: 20, gap: 12 },
  centro:       { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 20 },
  secao:        { fontSize: 16, fontWeight: '600', marginTop: 4 },
  cartao:       { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 14, gap: 8 },
  valor:        { fontSize: 20, fontWeight: 'bold' },
  titulo:       { fontSize: 15, fontWeight: '600' },
  pessoas:      { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  pessoa:       { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detalhe:      { fontSize: 13, color: cores.textoMedio },
  erro:         { fontSize: 13, color: cores.negativo },
  fichas:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ficha:        { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 10, paddingHorizontal: 14 },
  fichaTexto:   { fontSize: 14 },
  ativa:        { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  input:        { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12, fontSize: 15 },
  botao:        { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center' },
  desabilitado: { opacity: 0.5 },
  botaoTexto:   { color: '#fff', fontWeight: '600', fontSize: 15 },
  link:         { color: cores.primaria, fontSize: 14, paddingVertical: 4 },
});
