import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { getDividas } from '@/src/services/api/dividas';
import { cores } from '@/src/theme/tokens';
import { formatCurrency, formatDate } from '@/src/utils/formatters';
import type { Divida } from '@/src/types';

export type EscolhaDeDivida = { dividaId: number; parcela: number | null; antecipacaoId?: number | null; entrada?: boolean };
type Escolha = EscolhaDeDivida;

/**
 * Liga a linha do extrato a uma dívida sua. Entrada: o dinheiro do empréstimo que caiu na conta (escolhe a dívida;
 * não é receita). Saída: a parcela debitada da conta (escolhe a dívida do banco daquela conta e a parcela).
 */
export function CreditoDeDivida({
  saida, contaId, escolha, onEscolher,
}: { saida: boolean; contaId: number; escolha: Escolha | null; onEscolher: (e: Escolha) => void }) {
  const [dividas, setDividas] = useState<Divida[] | null>(null);
  const [aberta, setAberta] = useState<number | null>(null);

  useEffect(() => {
    getDividas().then(setDividas).catch(() => setDividas([]));
  }, []);

  if (!dividas) return <ActivityIndicator />;
  const lista = saida ? dividas.filter((d) => d.tipo === 'fatura' || (d.tipo === 'banco' && d.cartao_conta_id === contaId)) : dividas.filter((d) => d.tipo !== 'fatura' || d.cartao_conta_id === contaId);
  if (lista.length === 0) {
    return (
      <Text style={styles.ajuda}>
        {saida
          ? 'Nenhum empréstimo do banco ou parcelamento de fatura cadastrado. Cadastre em Mais → Dívidas e volte aqui.'
          : 'Você ainda não cadastrou nenhuma dívida. Cadastre em Mais → Dívidas e volte aqui.'}
      </Text>
    );
  }

  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.ajuda}>
        {saida ? 'Esta saída é a parcela de qual empréstimo? Ela passa a valer como paga, e o gasto é só o juro.' : 'Este dinheiro é de qual empréstimo? Ele não conta como receita.'}
      </Text>
      {lista.map((d) => {
        const ativa = escolha?.dividaId === d.id;
        // parcela e quitação saem da conta da dívida; a entrada do parcelamento sai da conta corrente, qualquer uma sua
        const daConta = d.cartao_conta_id === contaId;
        return (
          <View key={d.id} style={{ gap: 6 }}>
            <Pressable
              style={[styles.item, ativa && styles.ativo]}
              onPress={() => (saida ? setAberta(aberta === d.id ? null : d.id) : onEscolher({ dividaId: d.id, parcela: null, antecipacaoId: null }))}
              accessibilityRole="button"
            >
              <Text style={styles.titulo}>{d.descricao}</Text>
              <Text style={styles.ajuda}>
                {saida ? `${d.parcelas_pagas} de ${d.quantidade_parcelas} parcelas pagas · toque para escolher ${daConta ? `a parcela, a quitação${d.tipo === 'fatura' ? ' ou a entrada' : ''}` : 'a entrada'}` : `Recebido ${formatCurrency(d.principal)} · ${d.quantidade_parcelas} parcelas`}
              </Text>
            </Pressable>
            {saida && aberta === d.id && d.tipo === 'fatura' && (
              <Pressable
                style={[styles.parcela, ativa && escolha?.entrada === true && styles.ativo]}
                onPress={() => onEscolher({ dividaId: d.id, parcela: null, antecipacaoId: null, entrada: true })}
                accessibilityRole="button"
              >
                <Text style={styles.titulo}>Entrada do parcelamento</Text>
                <Text style={styles.ajuda}>debitada da conta corrente; vale como pagamento da fatura, não é gasto novo</Text>
              </Pressable>
            )}
            {saida && aberta === d.id && daConta &&
              (d.antecipacoes ?? []).map((a) => (
                <Pressable
                  key={`q${a.id}`}
                  style={[styles.parcela, ativa && escolha?.antecipacaoId === a.id && styles.ativo]}
                  onPress={() => onEscolher({ dividaId: d.id, parcela: null, antecipacaoId: a.id })}
                  accessibilityRole="button"
                >
                  <Text style={styles.titulo}>Quitação {a.total ? 'total' : 'parcial'} · {formatCurrency(a.valor_pago)}</Text>
                  <Text style={styles.ajuda}>paga em {formatDate(a.data)}</Text>
                </Pressable>
              ))}
            {saida && aberta === d.id && daConta &&
              d.parcelas
                .filter((p) => p.automatica)
                .map((p) => (
                  <Pressable
                    key={p.numero}
                    style={[styles.parcela, ativa && escolha?.parcela === p.numero && styles.ativo]}
                    onPress={() => onEscolher({ dividaId: d.id, parcela: p.numero, antecipacaoId: null })}
                    accessibilityRole="button"
                  >
                    <Text style={styles.titulo}>{p.ordem ?? p.numero}ª parcela · {formatCurrency(p.valor)}</Text>
                    <Text style={styles.ajuda}>vence em {formatDate(p.vencimento)}</Text>
                  </Pressable>
                ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  item:    { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, gap: 2 },
  parcela: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 10, gap: 2, marginLeft: 16 },
  ativo:   { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  titulo:  { fontSize: 15, fontWeight: '600', color: cores.textoForte },
  ajuda:   { fontSize: 13, color: '#777' },
});
