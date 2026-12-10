import { useCallback } from 'react';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { DespesaLeitura } from '@/src/components/domain/DespesaLeitura';
import type { Compra } from '@/src/types';

// Leitura da despesa em tela cheia: o "Ver detalhes" do celular e os links de
// outras telas (acerto, conferência de saldo, estornos). Acima da largura de
// painel duplo, a lista abre a mesma leitura no painel ao lado.
export default function VerDespesaScreen() {
  const params = useLocalSearchParams<{ id: string; corrigir?: string }>();
  const navigation = useNavigation();
  const id = Number(params.id);

  const aoCarregar = useCallback(
    (compra: Compra) => navigation.setOptions({ title: compra.descricao || 'Despesa' }),
    [navigation]
  );

  return (
    <DespesaLeitura
      id={id}
      corrigir={params.corrigir === '1'}
      onCarregado={aoCarregar}
      onEditar={(compraId) => router.push({ pathname: '/(app)/despesas/[id]/editar', params: { id: compraId } })}
      onFim={() => router.back()}
    />
  );
}
