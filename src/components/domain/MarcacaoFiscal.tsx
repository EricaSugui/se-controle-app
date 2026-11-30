import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { naturezaSugerida, rotuloDoStatus } from '@/src/utils/fiscal';
import { cores, raio } from '@/src/theme/tokens';
import type { MembroCasa, NaturezaFiscal, StatusFiscal } from '@/src/types';

export type MarcacaoAtual = {
  fiscal_status: StatusFiscal | null;
  natureza_fiscal_id: number | null;
  beneficiario_id: number | null;
};

type Props = {
  naturezas: NaturezaFiscal[];
  membros: MembroCasa[];
  categoriaId: number | null;
  atual: MarcacaoAtual;
  salvando: boolean;
  onSalvar: (decisao: MarcacaoAtual) => void;
};

/**
 * A decisão final de uma despesa (a categoria só sugere): sem revisão, não
 * dedutível, ou dedutível com a natureza e o beneficiário (a pessoa a quem a
 * despesa serviu, com ou sem login). Sem revisão e não dedutível salvam na
 * hora; dedutível pede a natureza e o botão Salvar.
 */
export function MarcacaoFiscal({ naturezas, membros, categoriaId, atual, salvando, onSalvar }: Props) {
  const sugerida = naturezaSugerida(naturezas, categoriaId) ?? (naturezas.length === 1 ? naturezas[0] : null);
  const [editandoDedutivel, setEditandoDedutivel] = useState(atual.fiscal_status === 'dedutivel');
  const [natureza, setNatureza] = useState<number | null>(atual.natureza_fiscal_id ?? sugerida?.id ?? null);
  const [beneficiario, setBeneficiario] = useState<number | null>(atual.beneficiario_id);

  // outra despesa ou decisão gravada: recomeça do que está guardado
  useEffect(() => {
    setEditandoDedutivel(atual.fiscal_status === 'dedutivel');
    setNatureza(atual.natureza_fiscal_id ?? sugerida?.id ?? null);
    setBeneficiario(atual.beneficiario_id);
    // sugerida depende de categoria e catálogo; entra pelos ids para não recriar a cada render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [atual.fiscal_status, atual.natureza_fiscal_id, atual.beneficiario_id, sugerida?.id]);

  const opcoesDeStatus: { rotulo: string; valor: StatusFiscal | null; ativo: boolean; aoPressionar: () => void }[] = [
    { rotulo: rotuloDoStatus(null), valor: null, ativo: !editandoDedutivel && atual.fiscal_status === null, aoPressionar: () => { setEditandoDedutivel(false); onSalvar({ fiscal_status: null, natureza_fiscal_id: null, beneficiario_id: null }); } },
    { rotulo: rotuloDoStatus('dedutivel'), valor: 'dedutivel', ativo: editandoDedutivel, aoPressionar: () => setEditandoDedutivel(true) },
    { rotulo: rotuloDoStatus('nao_dedutivel'), valor: 'nao_dedutivel', ativo: !editandoDedutivel && atual.fiscal_status === 'nao_dedutivel', aoPressionar: () => { setEditandoDedutivel(false); onSalvar({ fiscal_status: 'nao_dedutivel', natureza_fiscal_id: null, beneficiario_id: null }); } },
  ];

  return (
    <View style={styles.bloco}>
      <View style={styles.chips}>
        {opcoesDeStatus.map((o) => (
          <Pressable key={o.rotulo} style={[styles.chip, o.ativo && styles.chipAtivo]} onPress={o.aoPressionar} disabled={salvando}>
            <Text style={[styles.chipTexto, o.ativo && styles.chipTextoAtivo]}>{o.rotulo}</Text>
          </Pressable>
        ))}
      </View>

      {editandoDedutivel && (
        <>
          <Text style={styles.label}>Natureza</Text>
          <View style={styles.chips}>
            {naturezas.map((n) => {
              const ativa = natureza === n.id;
              return (
                <Pressable key={n.id} style={[styles.chip, ativa && styles.chipAtivo]} onPress={() => setNatureza(n.id)}>
                  <Text style={[styles.chipTexto, ativa && styles.chipTextoAtivo]}>
                    {n.nome}{sugerida?.id === n.id ? ' · sugerida' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Para quem foi (beneficiário)</Text>
          <View style={styles.chips}>
            <Pressable style={[styles.chip, beneficiario === null && styles.chipAtivo]} onPress={() => setBeneficiario(null)}>
              <Text style={[styles.chipTexto, beneficiario === null && styles.chipTextoAtivo]}>Não informar</Text>
            </Pressable>
            {membros.map((m) => {
              const ativo = beneficiario === m.pessoa_id;
              return (
                <Pressable key={m.pessoa_id} style={[styles.chip, ativo && styles.chipAtivo]} onPress={() => setBeneficiario(m.pessoa_id)}>
                  <Text style={[styles.chipTexto, ativo && styles.chipTextoAtivo]}>{m.nome}</Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            style={[styles.botao, (natureza == null || salvando) && styles.desabilitado]}
            disabled={natureza == null || salvando}
            onPress={() => onSalvar({ fiscal_status: 'dedutivel', natureza_fiscal_id: natureza, beneficiario_id: beneficiario })}
          >
            {salvando ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={styles.botaoTexto}>Salvar</Text>}
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:          { gap: 10 },
  label:          { fontSize: 13, color: cores.textoMedio },
  chips:          { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip:           { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 12 },
  chipAtivo:      { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  chipTexto:      { fontSize: 14, color: cores.textoMedio },
  chipTextoAtivo: { color: cores.primaria, fontWeight: '600' },
  botao:          { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 12, alignItems: 'center' },
  desabilitado:   { opacity: 0.5 },
  botaoTexto:     { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
});
