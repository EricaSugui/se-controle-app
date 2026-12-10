import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { deleteReceita, getReceita } from '@/src/services/api/receitas';
import { getCasas } from '@/src/services/api/casas';
import { MarcaRecorrencia } from '@/src/components/ui/MarcaRecorrencia';
import { useMoedaDaCasa } from '@/src/context/MoedasContext';
import { MOTIVO_SEM_PERMISSAO } from '@/src/utils/acaoDaDespesa';
import { mensagemDeExclusaoDaReceita } from '@/src/utils/receita';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { nomeCasa } from '@/src/utils/casas';
import { rotuloMoedaDaApi } from '@/src/utils/linhaDespesa';
import { cores, raio } from '@/src/theme/tokens';
import type { Casa, Receita } from '@/src/types';

export type Props = {
  id: number;
  /** Editar leva ao formulário: tela cheia ou o painel ao lado, quem usa decide. */
  onEditar: (id: number) => void;
  /** Depois de excluir. */
  onFim: () => void;
  /** A receita carregada: a tela cheia usa para o título. */
  onCarregado?: (receita: Receita) => void;
};

// Leitura da receita: tudo o que o app sabe dela, sem formulário. Mesmo
// padrão da leitura da despesa (docs/planos/detalhe-da-despesa.md, entrega 4).
// Receita não entra em acerto: com permissão, sempre se edita.
export function ReceitaLeitura({ id, onEditar, onFim, onCarregado }: Props) {
  const [receita, setReceita] = useState<Receita | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [casas, setCasas] = useState<Casa[]>([]);
  const moeda = useMoedaDaCasa(receita?.casa_id);

  const carregar = useCallback(() => {
    if (!id) return;
    setErro(null);
    getReceita(id)
      .then((r) => {
        setReceita(r);
        onCarregado?.(r);
      })
      .catch((e: Error) => setErro(e.message));
    // onCarregado fica de fora: quem passa costuma recriar a função a cada render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // no painel o id muda sem a tela reganhar foco
  useEffect(() => {
    setReceita(null);
    carregar();
  }, [carregar]);
  useFocusEffect(carregar);
  useFocusEffect(useCallback(() => { getCasas().then(setCasas).catch(() => {}); }, []));

  if (erro) {
    return (
      <View style={styles.center}>
        <Text style={styles.erro}>{erro}</Text>
        <Pressable onPress={carregar} style={styles.retry}>
          <Text style={styles.retryTexto}>Tentar novamente</Text>
        </Pressable>
      </View>
    );
  }
  if (receita == null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const casa = casas.find((c) => c.id === receita.casa_id);

  function excluir() {
    const r = receita!;
    confirmar(
      { titulo: 'Excluir receita', mensagem: mensagemDeExclusaoDaReceita(r), textoConfirmar: 'Excluir' },
      () => {
        deleteReceita(r.id)
          .then(onFim)
          .catch((e: Error) => notificar('Erro', e.message));
      }
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.cabecalho}>
        <Text style={styles.titulo}>{receita.observacao || receita.origem_nome || 'Receita'}</Text>
        <Text style={styles.valor}>{formatCurrency(receita.valor_liquido, moeda)}</Text>
        <Text style={styles.subtitulo}>{[receita.observacao ? receita.origem_nome : null, receita.pessoa_nome ?? 'A casa'].filter(Boolean).join(' · ')}</Text>
        {receita.receita_fixa_id != null && (
          <View style={styles.marcas}>
            <MarcaRecorrencia tipo="receita" referencia={receita.competencia_referencia ?? null} competencia={receita.competencia ?? ''} />
          </View>
        )}
      </View>

      {receita.pode_editar ? (
        <View style={styles.acoes}>
          <Pressable style={[styles.botao, styles.botaoPrimario]} onPress={() => onEditar(receita.id)} accessibilityRole="button">
            <Text style={[styles.botaoTexto, { color: cores.textoInverso }]}>Editar</Text>
          </Pressable>
          <Pressable style={[styles.botao, styles.botaoSecundario]} onPress={excluir} accessibilityRole="button">
            <Text style={[styles.botaoTexto, { color: cores.negativo }]}>Excluir</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={styles.motivo}>{MOTIVO_SEM_PERMISSAO}</Text>
      )}

      <Secao titulo="Valor">
        <Linha rotulo="Líquido (entrou na conta)" valor={formatCurrency(receita.valor_liquido, moeda)} />
        {receita.descontos != null && <Linha rotulo="Descontos" valor={formatCurrency(receita.descontos, moeda)} />}
        {receita.valor_bruto != null && <Linha rotulo="Bruto" valor={formatCurrency(receita.valor_bruto, moeda)} />}
        {rotuloMoedaDaApi(receita) && <Linha rotulo="Em outra moeda" valor={rotuloMoedaDaApi(receita)!} />}
        <Linha rotulo="Conta" valor={receita.conta_destino_nome ?? '—'} />
      </Secao>

      <Secao titulo="Quando">
        <Linha rotulo="Data" valor={receita.data ? formatDate(receita.data) : '—'} />
        <Linha rotulo="Competência" valor={receita.competencia || '—'} />
      </Secao>

      <Secao titulo="Casa">
        <Linha rotulo="Casa" valor={casa ? nomeCasa(casa) : '—'} />
        <Linha rotulo="Quem recebeu" valor={receita.pessoa_nome ?? 'A casa'} />
        <Linha rotulo="Origem" valor={receita.origem_nome ?? '—'} />
      </Secao>

      <Secao titulo="Origem do lançamento">
        {receita.receita_fixa_id != null && (
          <Linha rotulo="Receita recorrente" valor={receita.competencia_referencia ? `Referente a ${receita.competencia_referencia}` : 'Sim'} />
        )}
        <Linha
          rotulo="Lançada"
          valor={[receita.lancado_por_nome && `por ${receita.lancado_por_nome}`, receita.created_at && `em ${formatDate(receita.created_at)}`].filter(Boolean).join(' ') || '—'}
        />
      </Secao>
    </ScrollView>
  );
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={styles.secao}>
      <Text style={styles.secaoTitulo}>{titulo}</Text>
      {children}
    </View>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={styles.linha}>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <Text style={styles.texto}>{valor}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center:          { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  container:       { padding: 24, gap: 12 },

  cabecalho:       { gap: 4 },
  titulo:          { fontSize: 18, fontWeight: '600', color: cores.textoForte },
  valor:           { fontSize: 24, fontWeight: '700', color: cores.positivo },
  subtitulo:       { fontSize: 13, color: cores.textoMedio },
  marcas:          { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },

  acoes:           { flexDirection: 'row', gap: 12 },
  botao:           { flex: 1, borderRadius: raio.md, padding: 12, alignItems: 'center' },
  botaoPrimario:   { backgroundColor: cores.primaria },
  botaoSecundario: { borderWidth: 1, borderColor: cores.borda },
  botaoTexto:      { fontWeight: '600', fontSize: 15 },
  motivo:          { fontSize: 13, color: cores.textoSuave },

  secao:           { gap: 6, marginTop: 16 },
  secaoTitulo:     { fontSize: 14, fontWeight: '600', color: cores.textoMedio, textTransform: 'uppercase', letterSpacing: 0.5 },
  linha:           { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: cores.bordaSuave },
  rotulo:          { fontSize: 13, color: cores.textoSuave },
  texto:           { fontSize: 13, color: cores.textoForte, flexShrink: 1, textAlign: 'right' },

  erro:            { color: cores.negativo, textAlign: 'center', padding: 16 },
  retry:           { padding: 10 },
  retryTexto:      { color: cores.primaria },
});
