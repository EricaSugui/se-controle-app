import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ativarCartaoConta, desativarCartaoConta, getCartoesContas } from '@/src/services/api/cartoesContas';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { AVISO_SALDO_NEGATIVO } from '@/src/utils/carteira';
import { formatCurrency } from '@/src/utils/formatters';
import { moedaDaConta, rotuloMoedaDaConta } from '@/src/utils/moeda';
import type { CartaoConta } from '@/src/types';

export default function CartoesContasScreen() {
  const [itens, setItens] = useState<CartaoConta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const carregar = useCallback(() => {
    setLoading(true);
    setError(null);
    getCartoesContas(undefined, { comCarteiras: true })
      .then(setItens)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(carregar);

  function editar(item: CartaoConta) {
    router.push({
      pathname: '/(app)/mais/cartoes-contas/[id]',
      params: {
        id: item.id,
        nome: item.nome,
        tipo: item.tipo,
        titularId: item.titular_id != null ? String(item.titular_id) : '',
        limite: item.limite != null ? String(item.limite) : '',
        diaFechamento: item.dia_fechamento != null ? String(item.dia_fechamento) : '',
        diaVencimento: item.dia_vencimento != null ? String(item.dia_vencimento) : '',
        contaDebitoId: item.conta_debito_id != null ? String(item.conta_debito_id) : '',
        moeda: moedaDaConta(item),
        saldoBase: item.saldo_base != null ? String(item.saldo_base) : '',
        saldoBaseData: item.saldo_base_data ?? '',
      },
    });
  }

  function compartilhar(item: CartaoConta) {
    router.push({
      pathname: '/(app)/mais/cartoes-contas/visibilidade',
      params: { cartaoId: item.id, nome: item.nome, moeda: moedaDaConta(item) },
    });
  }

  function verFaturas(item: CartaoConta) {
    router.push({
      pathname: '/(app)/mais/cartoes-contas/faturas',
      params: { cartaoId: item.id, nome: item.nome, moeda: moedaDaConta(item) },
    });
  }

  function conferirSaldo(item: CartaoConta) {
    router.push({ pathname: '/(app)/mais/cartoes-contas/conferir', params: { cartaoId: item.id, nome: item.nome } });
  }

  function abrirCarteira(item: CartaoConta) {
    router.push({ pathname: '/(app)/mais/cartoes-contas/carteira', params: { cartaoId: item.id } });
  }

  function confirmarDesativar(item: CartaoConta) {
    confirmar(
      { titulo: 'Desativar', mensagem: `Deseja desativar "${item.nome}"?`, textoConfirmar: 'Desativar' },
      () => alternarStatus(item, false)
    );
  }

  async function alternarStatus(item: CartaoConta, ativar: boolean) {
    try {
      if (ativar) await ativarCartaoConta(item.id);
      else await desativarCartaoConta(item.id);
      carregar();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.erro}>{error}</Text>
        <Pressable onPress={carregar} style={styles.retry}>
          <Text style={styles.retryTexto}>Tentar novamente</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={itens}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.lista}
        ListEmptyComponent={(
          // Sem botão aqui: "+ Novo cartão/conta" já fica sempre visível.
          <EmptyState
            titulo="Nenhum cartão ou conta cadastrado"
            descricao="Use “+ Novo cartão/conta” para identificar como suas despesas foram pagas."
          />
        )}
        renderItem={({ item }: { item: CartaoConta }) => item.tipo === 'dinheiro' ? (
          <Pressable style={styles.item} onPress={() => abrirCarteira(item)}>
            <View style={styles.itemInfo}>
              <Text style={styles.itemNome}>{item.nome}</Text>
              <Text style={styles.itemTipo}>
                Dinheiro{rotuloMoedaDaConta(item) ? ` · ${rotuloMoedaDaConta(item)}` : ''}
                {item.saldo_atual == null ? ' · informe quanto há na mão' : ` · ${formatCurrency(item.saldo_atual, moedaDaConta(item))}`}
              </Text>
              {(item.saldo_atual ?? 0) < 0 && <Text style={styles.avisoSaldo}>{AVISO_SALDO_NEGATIVO}</Text>}
            </View>
            <Text style={styles.editar}>Abrir</Text>
          </Pressable>
        ) : (
          <View style={[styles.item, !item.ativo && styles.itemInativo]}>
            <View style={styles.itemInfo}>
              <Text style={styles.itemNome}>{item.nome}</Text>
              <Text style={styles.itemTipo}>
                {item.tipo === 'credito' ? 'Crédito' : item.tipo === 'debito' ? 'Débito' : 'Aplicação'}
                {rotuloMoedaDaConta(item) ? ` · ${rotuloMoedaDaConta(item)}` : ''}
                {item.papel === 'gestor' ? ' · você gerencia' : ''}
              </Text>
            </View>
            {item.pode_editar && (
              <View style={styles.acoes}>
                <Pressable onPress={() => editar(item)}>
                  <Text style={styles.editar}>Editar</Text>
                </Pressable>
                {/* compartilhar e ativar/desativar seguem só com o titular */}
                {item.papel === 'titular' && (
                  <Pressable onPress={() => compartilhar(item)}>
                    <Text style={styles.editar}>Compartilhar</Text>
                  </Pressable>
                )}
                {/* pode_editar não basta: só titular e quem gerencia veem a conferência */}
                {item.tipo !== 'credito' && moedaDaConta(item) === 'BRL' && (item.papel === 'titular' || item.papel === 'gestor') && (
                  <Pressable onPress={() => conferirSaldo(item)}>
                    <Text style={styles.editar}>Conferir saldo</Text>
                  </Pressable>
                )}
                {item.tipo === 'credito' && (
                  <Pressable onPress={() => verFaturas(item)}>
                    <Text style={styles.editar}>Faturas</Text>
                  </Pressable>
                )}
                {item.papel !== 'titular' ? null : item.ativo ? (
                  <Pressable onPress={() => confirmarDesativar(item)}>
                    <Text style={styles.desativar}>Desativar</Text>
                  </Pressable>
                ) : (
                  <Pressable onPress={() => alternarStatus(item, true)}>
                    <Text style={styles.ativar}>Ativar</Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        )}
      />
      <Pressable style={styles.botaoNovo} onPress={() => router.push('/(app)/mais/cartoes-contas/novo')}>
        <Text style={styles.botaoNovoTexto}>+ Novo cartão/conta</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  center:          { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  container:       { flex: 1 },
  lista:           { padding: 16, gap: 8, flexGrow: 1 },

  item:            { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f5f5f5', borderRadius: 8, padding: 14 },
  itemInativo:     { opacity: 0.5 },
  itemInfo:        { flex: 1 },
  itemNome:        { fontSize: 15, fontWeight: '500' },
  itemTipo:        { fontSize: 12, color: '#777', marginTop: 2 },
  avisoSaldo:      { fontSize: 12, color: '#e65100', marginTop: 4 },
  acoes:           { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 16, maxWidth: '65%' },
  editar:          { color: '#1565c0', fontSize: 14 },
  desativar:       { color: '#c62828', fontSize: 14 },
  ativar:          { color: '#2e7d32', fontSize: 14 },

  botaoNovo:       { margin: 16, backgroundColor: '#1565c0', borderRadius: 8, padding: 14, alignItems: 'center' },
  botaoNovoTexto:  { color: '#fff', fontWeight: '600', fontSize: 15 },

  erro:            { color: '#c62828', textAlign: 'center', padding: 16 },
  retry:           { padding: 10 },
  retryTexto:      { color: '#1565c0' },
});
