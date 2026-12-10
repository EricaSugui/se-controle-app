import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Sheet } from '@/src/components/ui/Sheet';
import { excluirImportacao, getPreviaExclusaoImportacao } from '@/src/services/api/importacoesExtrato';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { chaveDoLancamento, efeitosDaExclusao, escolhaParaExcluir, marcadosDeInicio, textoDaExclusao } from '@/src/utils/importacaoExtrato';
import { cores, raio } from '@/src/theme/tokens';
import type { LancamentoDaImportacao, PreviaExclusaoImportacao } from '@/src/types';

// Excluir uma importação feita na conta errada: a prévia diz o que sai e o que
// fica, e lista as despesas e receitas ligadas às linhas que saem. As da conta
// da importação vêm marcadas; a pessoa pode desmarcar. Plano:
// se-controle-workspace, docs/planos/excluir-importacao-e-senha.md, seção 2.

type Props = {
  /** null: fechado. */
  importacao: { id: number; titulo: string } | null;
  onFechar: () => void;
  onExcluida: (texto: string) => void;
};

export function ExcluirImportacaoSheet({ importacao, onFechar, onExcluida }: Props) {
  const [previa, setPrevia] = useState<PreviaExclusaoImportacao | null>(null);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [erro, setErro] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState(false);

  useEffect(() => {
    setPrevia(null);
    setErro(null);
    if (!importacao) return;
    let ativo = true;
    getPreviaExclusaoImportacao(importacao.id)
      .then((p) => {
        if (!ativo) return;
        setPrevia(p);
        setMarcados(marcadosDeInicio(p.lancamentos));
      })
      .catch((e: Error) => ativo && setErro(e.message));
    return () => {
      ativo = false;
    };
  }, [importacao]);

  function alternar(l: LancamentoDaImportacao) {
    if (!l.pode_excluir) return;
    const chave = chaveDoLancamento(l);
    setMarcados((atual) => {
      const novo = new Set(atual);
      if (novo.has(chave)) novo.delete(chave);
      else novo.add(chave);
      return novo;
    });
  }

  async function excluir() {
    if (!importacao || !previa) return;
    setExcluindo(true);
    setErro(null);
    try {
      const resultado = await excluirImportacao(importacao.id, escolhaParaExcluir(previa.lancamentos, marcados));
      onExcluida(textoDaExclusao(resultado));
    } catch (e: unknown) {
      setErro((e as Error).message);
    } finally {
      setExcluindo(false);
    }
  }

  return (
    <Sheet visivel={importacao != null} titulo={`Excluir a importação · ${importacao?.titulo ?? ''}`} onFechar={onFechar}>
      {!previa && !erro && <ActivityIndicator style={{ marginVertical: 24 }} />}
      {previa && (
        <ScrollView style={styles.rolagem} contentContainerStyle={{ gap: 8 }}>
          <Text style={styles.ajuda}>Para quando o arquivo foi importado na conta errada.</Text>
          {efeitosDaExclusao(previa).map((e) => (
            <Text key={e} style={styles.efeito}>• {e}</Text>
          ))}
          {previa.lancamentos.map((l) => {
            const marcado = marcados.has(chaveDoLancamento(l));
            return (
              <Pressable
                key={chaveDoLancamento(l)}
                style={[styles.lancamento, !l.pode_excluir && styles.travado]}
                onPress={() => alternar(l)}
                disabled={!l.pode_excluir}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: marcado, disabled: !l.pode_excluir }}
              >
                <Text style={styles.caixa}>{l.pode_excluir ? (marcado ? '☑' : '☐') : '–'}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.nome}>
                    {l.descricao || (l.tipo === 'compra' ? 'Despesa' : 'Receita')} · {formatCurrency(l.valor)}
                  </Text>
                  <Text style={styles.detalhe}>
                    {l.tipo === 'compra' ? 'Despesa' : 'Receita'} de {formatDate(l.data)} · {l.casa_nome}
                    {l.conta_nome ? ` · ${l.conta_nome}` : ' · sem conta'}
                  </Text>
                  {!l.pode_excluir && l.motivo && <Text style={styles.detalhe}>{l.motivo} Fica, só solta do extrato.</Text>}
                  {l.pode_excluir && !l.na_conta_da_importacao && <Text style={styles.detalhe}>Está em outra conta: já existia antes da importação.</Text>}
                  {l.pode_excluir && l.ligada_a_outras_linhas && <Text style={styles.detalhe}>Também explica uma linha que fica.</Text>}
                  {l.pode_excluir && l.em_acerto && marcado && <Text style={styles.alerta}>Já entrou num acerto: vira estorno.</Text>}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
      {erro && <Text style={styles.alerta}>{erro}</Text>}
      <View style={styles.botoes}>
        <Pressable
          style={[styles.botao, (!previa || excluindo) && styles.desabilitado]}
          onPress={excluir}
          disabled={!previa || excluindo}
          accessibilityRole="button"
        >
          {excluindo ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={styles.botaoTexto}>Excluir importação</Text>}
        </Pressable>
        <Pressable onPress={onFechar} accessibilityRole="button">
          <Text style={styles.cancelar}>Cancelar</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  rolagem:      { flexGrow: 0, flexShrink: 1 },
  ajuda:        { fontSize: 13, color: cores.textoMedio },
  efeito:       { fontSize: 14, color: cores.textoForte },
  lancamento:   { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 10 },
  travado:      { opacity: 0.7 },
  caixa:        { fontSize: 18, color: cores.primaria, width: 20, textAlign: 'center' },
  nome:         { fontSize: 14, fontWeight: '500', color: cores.textoForte },
  detalhe:      { fontSize: 12, color: cores.textoSuave, marginTop: 2 },
  alerta:       { fontSize: 12, color: cores.alerta, marginTop: 2 },
  botoes:       { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 12 },
  botao:        { flex: 1, backgroundColor: cores.negativo, borderRadius: raio.md, padding: 14, alignItems: 'center' },
  desabilitado: { opacity: 0.5 },
  botaoTexto:   { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
  cancelar:     { color: cores.textoMedio, fontSize: 14 },
});
