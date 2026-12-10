import { useCallback } from 'react';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { ReceitaLeitura } from '@/src/components/domain/ReceitaLeitura';
import type { Receita } from '@/src/types';

// Leitura da receita em tela cheia: o "Ver detalhes" do celular. Acima da
// largura de painel duplo, a lista abre a mesma leitura no painel ao lado.
export default function VerReceitaScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const id = Number(params.id);

  const aoCarregar = useCallback(
    (receita: Receita) => navigation.setOptions({ title: receita.observacao || receita.origem_nome || 'Receita' }),
    [navigation]
  );

  return (
    <ReceitaLeitura
      id={id}
      onCarregado={aoCarregar}
      onEditar={(receitaId) => router.push({ pathname: '/(app)/receitas/[id]/editar', params: { id: receitaId } })}
      onFim={() => router.back()}
    />
  );
}
