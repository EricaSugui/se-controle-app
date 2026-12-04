import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Dica } from '@/src/components/ui/Dica';
import { corrigirSaldoDePartida, desfazerCorrecaoDeSaldo } from '@/src/services/api/importacoesExtrato';
import { confirmar, notificar } from '@/src/utils/confirmar';
import {
  avisosDaConferencia, comSinal, confere, gruposDaConferencia, motivoSemComparacao, quantidadeDoGrupo, textoDaCorrecao, textoDaOpcao,
  textoSaldoDePartida, textoSituacao,
} from '@/src/utils/conferenciaSaldo';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { cores, raio } from '@/src/theme/tokens';
import type { ConferenciaSaldo, ItemConferencia, OpcaoDeAcerto } from '@/src/types';

const COMO_CALCULA = [
  'Saldo do Tenência: o saldo de partida da conta mais o que foi lançado depois dele (receitas, despesas no débito e faturas no vencimento).',
  'Despesas e receitas fixas previstas, ainda não registradas, não entram aqui.',
  'A conferência não cria nem altera lançamentos. O saldo de partida só muda se você pedir, e dá para desfazer.',
];

// Banco x Tenência no fim de um dia, e de onde vem a diferença.
export function ConferenciaDeSaldo({ conferencia: c, onMudou }: { conferencia: ConferenciaSaldo; onMudou: () => void }) {
  const [aberto, setAberto] = useState<string | null>(null);
  const [corrigindo, setCorrigindo] = useState(false);
  const correcao = textoDaCorrecao(c);

  function gravar(acao: () => Promise<void>) {
    acao()
      .then(() => {
        setCorrigindo(false);
        onMudou();
      })
      .catch((e: Error) => notificar('Não deu para salvar', e.message));
  }

  function usar(o: OpcaoDeAcerto) {
    const t = textoDaOpcao(o, c.data);
    confirmar(
      {
        titulo: 'Corrigir saldo de partida',
        mensagem: `${t.botao}. ${t.depois} A projeção de saldo também muda. Nenhuma despesa ou receita é alterada.${c.dia_em_aberto && o.data === c.data ? ' Atenção: esse dia ainda não acabou.' : ''}`,
        textoConfirmar: 'Corrigir',
        destrutivo: false,
      },
      () => gravar(() => corrigirSaldoDePartida(c.conta.id, o))
    );
  }

  function desfazer(id: number) {
    confirmar(
      { titulo: 'Desfazer correção', mensagem: 'O saldo de partida volta ao que era antes.', textoConfirmar: 'Desfazer', destrutivo: false },
      () => gravar(() => desfazerCorrecaoDeSaldo(c.conta.id, id))
    );
  }
  const semComparacao = motivoSemComparacao(c);
  const grupos = semComparacao ? [] : gruposDaConferencia(c);

  return (
    <View style={[styles.quadro, semComparacao ? styles.neutro : confere(c) ? styles.ok : styles.diferente]}>
      <Text style={styles.titulo}>Conferência em {formatDate(c.data)}</Text>
      <Linha rotulo="Banco" valor={formatCurrency(c.saldo_banco)} />

      {semComparacao ? (
        <Text style={styles.texto}>{semComparacao}</Text>
      ) : (
        <>
          <Linha rotulo="Tenência" valor={formatCurrency(c.saldo_tenencia ?? 0)} />
          <Linha rotulo="Diferença" valor={confere(c) ? `${formatCurrency(0)} · confere!` : comSinal(c.diferenca ?? 0)} forte />

          {avisosDaConferencia(c).map((a) => (
            <Text key={a} style={styles.aviso}>{a}</Text>
          ))}

          {!confere(c) && <Text style={styles.subtitulo}>De onde pode vir</Text>}
          {confere(c) && grupos.length > 0 && (
            <Text style={styles.aviso}>O saldo confere, mas estes itens se compensam. Vale olhar.</Text>
          )}
          {grupos.map((g) => (
            <View key={g.chave} style={styles.grupo}>
              <Pressable style={styles.grupoCabecalho} onPress={() => setAberto(aberto === g.chave ? null : g.chave)}>
                <Text style={styles.grupoTitulo}>{`${aberto === g.chave ? '▾' : '▸'} ${g.titulo} (${quantidadeDoGrupo(g)})`}</Text>
                <Text style={styles.grupoTotal}>{comSinal(g.total)}</Text>
              </Pressable>
              {aberto === g.chave && (
                <View style={styles.itens}>
                  <Text style={styles.ajuda}>{g.explicacao}</Text>
                  {g.blocos.map((b) => (
                    <View key={b.titulo ?? g.chave}>
                      {b.titulo && <Text style={styles.bloco}>{b.titulo}</Text>}
                      {b.itens.map((i) => (
                        <Item key={`${i.tipo}-${i.id}-${i.data}`} item={i} />
                      ))}
                    </View>
                  ))}
                </View>
              )}
            </View>
          ))}
          {c.sem_explicacao !== 0 && (
            <View style={styles.grupo}>
              <View style={styles.grupoCabecalho}>
                <Text style={styles.grupoTitulo}>Sem explicação</Text>
                <Text style={styles.grupoTotal}>{comSinal(c.sem_explicacao)}</Text>
              </View>
              <Text style={styles.ajuda}>Saldo de partida diferente, trecho sem extrato ou algo que o arquivo do banco não mostra.</Text>
            </View>
          )}
        </>
      )}
      <Text style={styles.aviso}>{textoSaldoDePartida(c)}</Text>
      {correcao && (
        <View>
          <Text style={styles.ajuda}>{correcao}</Text>
          {c.ultimo_ajuste?.pode_desfazer && (
            <Pressable onPress={() => desfazer(c.ultimo_ajuste!.id)}>
              <Text style={styles.acao}>Desfazer correção</Text>
            </Pressable>
          )}
        </View>
      )}
      {c.opcoes_de_acerto.length > 0 && (
        <Pressable onPress={() => setCorrigindo(!corrigindo)}>
          <Text style={styles.acao}>
            {`${corrigindo ? '▾' : '▸'} ${c.situacao === 'sem_saldo_base' ? 'Definir' : 'Corrigir'} saldo de partida`}
          </Text>
        </Pressable>
      )}
      {corrigindo &&
        c.opcoes_de_acerto.map((o) => {
          const t = textoDaOpcao(o, c.data);
          return (
            <View key={o.opcao} style={styles.opcao}>
              <Text style={styles.subtitulo}>{t.titulo}</Text>
              <Text style={styles.ajuda}>{t.quando}</Text>
              <Text style={styles.itemTexto}>{t.depois}</Text>
              <Pressable style={styles.botao} onPress={() => usar(o)}>
                <Text style={styles.botaoTexto}>{t.botao}</Text>
              </Pressable>
            </View>
          );
        })}

      <Dica rotulo="Como o Tenência calcula?" titulo="Conferência de saldo" paragrafos={COMO_CALCULA} />
    </View>
  );
}

function Linha({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <View style={styles.linha}>
      <Text style={[styles.texto, forte && styles.forte]}>{rotulo}</Text>
      <Text style={[styles.texto, forte && styles.forte]}>{valor}</Text>
    </View>
  );
}

// Compra abre a despesa; as outras linhas são só leitura.
function Item({ item: i }: { item: ItemConferencia }) {
  const abrir = i.tipo === 'compra' ? () => router.push({ pathname: '/(app)/despesas/[id]', params: { id: i.id } }) : undefined;
  const situacao = textoSituacao(i.situacao);
  return (
    <Pressable style={styles.item} onPress={abrir} disabled={!abrir}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.itemTexto, abrir && styles.link]} numberOfLines={1}>{i.descricao}</Text>
        <Text style={styles.ajuda}>{`${formatDate(i.data)}${situacao ? ` · ${situacao}` : ''}`}</Text>
      </View>
      <Text style={styles.itemTexto}>{comSinal(i.valor)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  quadro:         { borderRadius: raio.md, padding: 12, gap: 6, marginTop: 8 },
  ok:             { backgroundColor: cores.positivoSuave },
  diferente:      { backgroundColor: cores.alertaSuave },
  neutro:         { borderWidth: 1, borderColor: cores.borda },
  titulo:         { fontSize: 13, fontWeight: '600', color: cores.textoForte },
  subtitulo:      { fontSize: 13, fontWeight: '600', color: cores.textoForte, marginTop: 4 },
  linha:          { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  texto:          { fontSize: 14, color: cores.textoForte },
  forte:          { fontWeight: '700' },
  aviso:          { fontSize: 12, color: cores.textoMedio },
  grupo:          { gap: 4 },
  grupoCabecalho: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 4 },
  grupoTitulo:    { flex: 1, fontSize: 13, color: cores.textoForte },
  grupoTotal:     { fontSize: 13, fontWeight: '600', color: cores.textoForte },
  itens:          { backgroundColor: cores.fundo, borderRadius: raio.md, padding: 8, gap: 4 },
  bloco:          { fontSize: 12, fontWeight: '600', color: cores.textoMedio, marginTop: 4 },
  item:           { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  itemTexto:      { fontSize: 13, color: cores.textoForte },
  link:           { color: cores.primaria },
  acao:           { color: cores.primaria, fontSize: 14, paddingVertical: 4 },
  opcao:          { backgroundColor: cores.fundo, borderRadius: raio.md, padding: 10, gap: 4 },
  botao:          { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 10, alignItems: 'center', marginTop: 4 },
  botaoTexto:     { color: cores.textoInverso, fontWeight: '600', fontSize: 14 },
  ajuda:          { fontSize: 12, color: cores.textoSuave },
});
