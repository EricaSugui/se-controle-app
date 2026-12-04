import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CategoriaSelector } from '@/src/components/ui/CategoriaSelector';
import { SeletorDeCasa } from '@/src/components/ui/SeletorDeCasa';
import { useAuth } from '@/src/context/AuthContext';
import { getCategorias } from '@/src/services/api/categorias';
import { getDashboard } from '@/src/services/api/dashboard';
import { casaInicial } from '@/src/utils/casas';
import { competenciaAtual } from '@/src/utils/competencia';
import { cores } from '@/src/theme/tokens';
import type { CasaDashboard, Categoria, DecisaoMovimentoInput } from '@/src/types';

type Props = {
  /** O que concluir, ou null enquanto falta escolher. */
  onEscolher: (decisao: DecisaoMovimentoInput | null) => void;
};

// "Já lancei, mas não sei qual": o dinheiro abate numa casa e categoria agora,
// e a compra pode ser indicada depois.
export function EstornoAIdentificar({ onEscolher }: Props) {
  const { user } = useAuth();
  const [casas, setCasas] = useState<CasaDashboard[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [casaId, setCasaId] = useState<number | null>(null);
  const [categoriaId, setCategoriaId] = useState<number | null>(null);

  useEffect(() => {
    // o extrato é de banco brasileiro: só casas em reais
    getDashboard(competenciaAtual())
      .then((d) => {
        const emReais = d.casas.filter((c) => (c.moeda ?? 'BRL') === 'BRL');
        setCasas(emReais);
        setCasaId((atual) => atual ?? casaInicial(emReais, user?.casa_principal_id));
      })
      .catch(() => {});
    getCategorias(true).then(setCategorias).catch(() => {});
  }, [user?.casa_principal_id]);

  useEffect(() => {
    onEscolher(casaId != null && categoriaId != null ? { estorno_a_identificar: { casa_id: casaId, categoria_id: categoriaId } } : null);
    // onEscolher fica de fora: é um setState do pai
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [casaId, categoriaId]);

  return (
    <View style={styles.bloco}>
      <Text style={styles.pergunta}>Onde abater?</Text>
      <SeletorDeCasa casas={casas} valor={casaId} titulo="Abater em" onChange={setCasaId} />
      <CategoriaSelector categorias={categorias} categoriaSelecionadaId={categoriaId} onSelect={setCategoriaId} />
      <Text style={styles.ajuda}>
        O valor abate o gasto agora, dividido pelo combinado do mês, e fica marcado como estorno a identificar. Quando
        descobrir a compra, abra o estorno em Despesas e ligue a ela.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:    { gap: 8 },
  pergunta: { fontSize: 15, fontWeight: '600' },
  ajuda:    { fontSize: 13, color: cores.textoSuave },
});
