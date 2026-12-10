import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CartaoContaSelector } from '@/src/components/ui/CartaoContaSelector';
import { FormaPagamentoSelector } from '@/src/components/ui/FormaPagamentoSelector';
import { CurrencyInput } from '@/src/components/ui/CurrencyInput';
import { formatCurrency } from '@/src/utils/formatters';
import { contaAoTrocarForma, contasDaForma, contasDoSeletor, formaAceitaConta, formaDaConta, rotuloDaContaDaForma } from '@/src/utils/carteira';
import { MAXIMO_DE_MEIOS, meioParcelado, meioVazio, parcelasDoMeio, valoresDosMeios, type MeioRascunho } from '@/src/utils/meiosDaCompra';
import { cores, raio } from '@/src/theme/tokens';
import { useBreakpoint } from '@/src/hooks/useBreakpoint';
import type { CartaoConta, FormaPagamento } from '@/src/types';

type Props = {
  total: number | null;
  onTotalChange: (v: number | null) => void;
  meios: MeioRascunho[];
  onChange: (meios: MeioRascunho[]) => void;
  cartoes: CartaoConta[];
  formas: FormaPagamento[];
  moeda: string;
  /** Texto do que falta para salvar (vem de erroDosMeios). */
  erro: string | null;
};

// "Pagar com mais de um meio": o total, e para cada meio a conta, o valor e as
// parcelas. O último meio é o que falta do total. As parcelas vêm divididas, com
// os centavos na primeira, e podem ser acertadas uma a uma para bater com a nota.
// Plano: docs/planos/compra-paga-por-dois-meios.md (workspace).
export function MeiosDaCompra({ total, onTotalChange, meios, onChange, cartoes, formas, moeda, erro }: Props) {
  const [ajustando, setAjustando] = useState<number | null>(null);
  // tela larga: forma e conta lado a lado, como no formulário comum
  const { amplo } = useBreakpoint();
  const valores = valoresDosMeios(total, meios);

  const formaDoMeio = (id: number | null | undefined) => formas.find((f) => f.id === id);

  function mudar(i: number, parte: Partial<MeioRascunho>) {
    onChange(meios.map((m, j) => (j === i ? { ...m, ...parte } : m)));
  }

  return (
    <View style={styles.bloco}>
      <Text style={styles.label}>Total da compra</Text>
      <CurrencyInput moeda={moeda} value={total} onChange={onTotalChange} />

      {meios.map((m, i) => {
        const ultimo = i === meios.length - 1;
        const valor = valores[i];
        const parcelas = parcelasDoMeio(m, valor);
        return (
          <View key={i} style={styles.meio}>
            <View style={styles.cabecalho}>
              <Text style={styles.titulo}>Meio {i + 1}</Text>
              {meios.length > 2 && (
                <Pressable onPress={() => onChange(meios.filter((_, j) => j !== i))}>
                  <Text style={styles.link}>Remover</Text>
                </Pressable>
              )}
            </View>
            {/* como no formulário comum: primeiro a forma, depois as contas que combinam com ela */}
            <View style={amplo && styles.ladoALado}>
            {formas.length > 0 && (
              <View style={[styles.coluna, amplo && styles.metade]}>
                <Text style={styles.label}>Forma de pagamento</Text>
                <FormaPagamentoSelector
                  formas={formas}
                  formaSelecionadaId={m.formaPagamentoId ?? null}
                  onSelect={(id) =>
                    mudar(i, { formaPagamentoId: id, cartaoContaId: contaAoTrocarForma(m.cartaoContaId, formaDoMeio(id), contasDoSeletor(cartoes)) })
                  }
                />
              </View>
            )}
            <View style={[styles.coluna, amplo && styles.metade]}>
            <Text style={styles.label}>{rotuloDaContaDaForma(formaDoMeio(m.formaPagamentoId))}</Text>
            <CartaoContaSelector
              contas={contasDaForma(formaDoMeio(m.formaPagamentoId), contasDoSeletor(cartoes))}
              moeda={moeda}
              contaSelecionadaId={m.cartaoContaId}
              onSelect={(id) => {
                // a forma só muda se não combinar com a conta escolhida
                const conta = cartoes.find((c) => c.id === id);
                const forma = formaAceitaConta(formaDoMeio(m.formaPagamentoId), conta) ? null : formaDaConta(conta, formas);
                mudar(i, { cartaoContaId: id, ...(forma ? { formaPagamentoId: forma.id } : {}) });
              }}
            />
            </View>
            </View>
            <Text style={styles.label}>{ultimo ? 'O resto' : 'Valor neste meio'}</Text>
            {ultimo ? (
              <Text style={styles.resto}>{valor == null ? '—' : formatCurrency(valor, moeda)}</Text>
            ) : (
              <CurrencyInput moeda={moeda} value={m.valor} onChange={(v) => mudar(i, { valor: v, parcelas: null })} />
            )}
            <View style={styles.opcoes}>
              {[false, true].map((sim) => {
                const ativa = meioParcelado(m) === sim;
                return (
                  <Pressable
                    key={String(sim)}
                    style={[styles.opcao, ativa && styles.opcaoAtiva]}
                    onPress={() => !ativa && mudar(i, { parcelado: sim, totalParcelas: sim ? '2' : '1', parcelas: null })}
                  >
                    <Text style={[styles.opcaoTexto, ativa && styles.opcaoTextoAtivo]}>{sim ? 'Parcelado' : 'À vista'}</Text>
                  </Pressable>
                );
              })}
            </View>
            {meioParcelado(m) && (
              <View style={styles.linhaParcelas}>
                <View style={styles.colunaParcelas}>
                  <Text style={styles.label}>Parcelas</Text>
                  <TextInput
                    style={[styles.input, styles.inputParcelas]}
                    value={m.totalParcelas}
                    onChangeText={(v) => mudar(i, { totalParcelas: v.replace(/\D/g, ''), parcelas: null })}
                    keyboardType="number-pad"
                    placeholder="2"
                    maxLength={3}
                    accessibilityLabel={`Quantidade de parcelas do meio ${i + 1}`}
                  />
                </View>
                <Text style={[styles.detalhe, styles.cadaParcela]}>
                  {parcelas.length > 1 ? `${parcelas.length}x de ${formatCurrency(parcelas[parcelas.length - 1], moeda)}` : 'Informe 2 parcelas ou mais (com 1, escolha À vista).'}
                </Text>
              </View>
            )}
            {meioParcelado(m) && parcelas.length > 1 && (
              <>
                <Pressable onPress={() => setAjustando(ajustando === i ? null : i)}>
                  <Text style={styles.link}>
                    {ajustando === i ? 'Fechar o ajuste das parcelas' : `${parcelas.length}x · ajustar o valor de cada parcela`}
                  </Text>
                </Pressable>
                {ajustando === i &&
                  parcelas.map((p, k) => (
                    <View key={k} style={styles.parcela}>
                      <Text style={styles.detalhe}>Parcela {k + 1}</Text>
                      <View style={{ flex: 1 }}>
                        <CurrencyInput
                          moeda={moeda}
                          value={p}
                          onChange={(v) => mudar(i, { parcelas: parcelas.map((x, n) => (n === k ? v ?? 0 : x)) })}
                        />
                      </View>
                    </View>
                  ))}
              </>
            )}
          </View>
        );
      })}

      {meios.length < MAXIMO_DE_MEIOS && (
        <Pressable onPress={() => onChange([...meios, meioVazio()])}>
          <Text style={styles.link}>+ Adicionar meio</Text>
        </Pressable>
      )}
      {erro && <Text style={styles.erro}>{erro}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:      { gap: 8 },
  label:      { fontSize: 14, fontWeight: '600' },
  meio:       { gap: 8, borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12 },
  cabecalho:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titulo:     { fontSize: 15, fontWeight: '600' },
  input:      { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12, fontSize: 15 },
  resto:      { fontSize: 16, fontWeight: '600' },
  parcela:    { flexDirection: 'row', alignItems: 'center', gap: 12 },
  detalhe:    { fontSize: 13, color: cores.textoMedio, width: 80 },
  link:       { color: cores.primaria, fontSize: 14 },
  opcoes:     { flexDirection: 'row', gap: 8 },
  ladoALado:  { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  coluna:     { gap: 8 },
  metade:     { flex: 1 },
  opcao:      { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 14 },
  opcaoAtiva: { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  opcaoTexto: { fontSize: 14, color: cores.textoMedio },
  opcaoTextoAtivo: { color: cores.primaria, fontWeight: '600' },
  linhaParcelas: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  colunaParcelas: { width: 84, gap: 6 },
  inputParcelas: { textAlign: 'center' },
  cadaParcela: { flex: 1, width: undefined, paddingBottom: 14 },
  erro:       { fontSize: 13, color: cores.negativo },
});
