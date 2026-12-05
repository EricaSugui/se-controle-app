import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import { casaInicial, textoDiasDeDiferenca } from '@/src/utils/pagamentoDeAcerto';
import { cores, raio } from '@/src/theme/tokens';
import type { CasaParaAcerto, DecisaoMovimentoInput, MovimentoRevisao } from '@/src/types';

type Props = {
  movimento: MovimentoRevisao;
  casas: CasaParaAcerto[];
  saida: boolean;
  /** null enquanto a escolha não está completa. */
  onEscolher: (decisao: DecisaoMovimentoInput | null) => void;
};

// A linha é um pagamento de acerto: ligar a um já registrado ou registrar um
// novo escolhendo a casa e a outra pessoa (nunca a conta dela).
export function PagamentoDeAcerto({ movimento: m, casas, saida, onEscolher }: Props) {
  const pagamentos = m.pagamentos_de_acerto ?? [];
  const [pagamentoId, setPagamentoId] = useState<number | null>(pagamentos.length === 1 ? pagamentos[0].id : null);
  const [casaId, setCasaId] = useState<number | null>(casaInicial(casas));
  const [pessoaId, setPessoaId] = useState<number | null>(null);
  const casa = casas.find((c) => c.casa_id === casaId) ?? null;

  function ligar(id: number) {
    setPagamentoId(id);
    setPessoaId(null);
    onEscolher({ acerto_pagamento_id: id });
  }

  function registrar(casa: number, pessoa: number) {
    setPagamentoId(null);
    setPessoaId(pessoa);
    onEscolher({ acerto_novo: { casa_id: casa, pessoa_id: pessoa } });
  }

  function trocarCasa(id: number) {
    setCasaId(id);
    setPessoaId(null);
    if (pagamentoId == null) onEscolher(null);
  }

  return (
    <View style={styles.bloco}>
      {pagamentos.length > 0 && (
        <>
          <Text style={styles.titulo}>Já registrado no acerto</Text>
          {pagamentos.map((p) => (
            <Pressable key={p.id} style={[styles.opcao, pagamentoId === p.id && styles.ativa]} onPress={() => ligar(p.id)}>
              <Text style={styles.opcaoTitulo}>{p.de_nome} → {p.para_nome}</Text>
              <Text style={styles.detalhe}>
                {formatCurrency(p.valor)} · {formatDate(p.data)}{textoDiasDeDiferenca(p.dias_de_diferenca)} · {p.casa_nome}
              </Text>
            </Pressable>
          ))}
        </>
      )}

      {casas.length > 0 && (
        <>
          <Text style={styles.titulo}>{pagamentos.length > 0 ? 'Ou registrar outro pagamento' : 'Registrar o pagamento'}</Text>
          {pagamentos.length > 0 && (
            <Text style={styles.detalhe}>Se for o mesmo que está acima, ligue a ele: registrar outro conta duas vezes.</Text>
          )}
          {casas.length > 1 && (
            <View style={styles.fichas}>
              {casas.map((c) => (
                <Pressable key={c.casa_id} style={[styles.ficha, casaId === c.casa_id && styles.ativa]} onPress={() => trocarCasa(c.casa_id)}>
                  <Text style={styles.fichaTexto}>{c.casa_nome}</Text>
                </Pressable>
              ))}
            </View>
          )}
          {casa && (
            <>
              <Text style={styles.detalhe}>
                {saida ? 'Para quem foi o pagamento?' : 'De quem veio o pagamento?'}
                {casas.length === 1 ? ` (${casa.casa_nome})` : ''}
              </Text>
              <View style={styles.fichas}>
                {casa.pessoas.map((p) => (
                  <Pressable key={p.id} style={[styles.ficha, pessoaId === p.id && styles.ativa]} onPress={() => registrar(casa.casa_id, p.id)}>
                    <Text style={styles.fichaTexto}>{p.nome}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
        </>
      )}

      <Text style={styles.detalhe}>Muda o saldo da conta e abate no acerto. Não é gasto nem receita.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:       { gap: 8 },
  titulo:      { fontSize: 14, fontWeight: '600', marginTop: 4 },
  opcao:       { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12, gap: 2 },
  opcaoTitulo: { fontSize: 14, fontWeight: '500' },
  detalhe:     { fontSize: 13, color: cores.textoMedio },
  fichas:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ficha:       { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 10, paddingHorizontal: 14 },
  fichaTexto:  { fontSize: 14 },
  ativa:       { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
});
