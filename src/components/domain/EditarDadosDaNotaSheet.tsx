import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CurrencyInput } from '@/src/components/ui/CurrencyInput';
import { DatePickerField } from '@/src/components/ui/DatePickerField';
import { Sheet } from '@/src/components/ui/Sheet';
import { atualizarComprovante } from '@/src/services/api/comprovantes';
import { notificar } from '@/src/utils/confirmar';
import { aplicarCandidatos, dadosDaNota, dadosParaApi, erroDoDocumento, type DadosDaNota, type MoedaDaNota } from '@/src/utils/comprovantes';
import { MOEDAS_ESTRANGEIRAS } from '@/src/utils/moeda';
import { cores, raio } from '@/src/theme/tokens';
import type { CandidatosDaNota, Comprovante } from '@/src/types';

type Props = {
  visivel: boolean;
  comprovante: Comprovante;
  /** Com o comprovante já atualizado. */
  onSalvo: (atualizado: Comprovante) => void;
  onFechar: () => void;
  /** O que a leitura da nota achou: abre o formulário já preenchido, para a pessoa conferir. */
  candidatos?: CandidatosDaNota | null;
};

const MOEDAS: { codigo: MoedaDaNota; simbolo: string }[] = [{ codigo: 'BRL', simbolo: 'R$' }, ...MOEDAS_ESTRANGEIRAS];

/**
 * "Dados da nota": o que a nota diz (estabelecimento, CPF/CNPJ do emitente,
 * data, valor e moeda, observação). É sugestão, separada da despesa: serve
 * para conferir, sugerir a despesa que combina e exportar para o contador.
 */
export function EditarDadosDaNotaSheet({ visivel, comprovante, onSalvo, onFechar, candidatos = null }: Props) {
  const [dados, setDados] = useState<DadosDaNota>(() => dadosDaNota(comprovante));
  const [salvando, setSalvando] = useState(false);

  // reabrir (ou trocar de comprovante) recomeça do que está guardado
  useEffect(() => {
    if (visivel) setDados(candidatos ? aplicarCandidatos(dadosDaNota(comprovante), candidatos) : dadosDaNota(comprovante));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visivel, comprovante, candidatos]);

  const set = <K extends keyof DadosDaNota>(campo: K, valor: DadosDaNota[K]) => setDados((d) => ({ ...d, [campo]: valor }));
  const erroDocumento = erroDoDocumento(dados.documento);

  async function salvar() {
    if (erroDocumento) return;
    setSalvando(true);
    try {
      onSalvo(await atualizarComprovante(comprovante.id, dadosParaApi(dados)));
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Sheet visivel={visivel} titulo="Dados da nota" onFechar={onFechar}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
        <Text style={styles.ajuda}>O que está escrito na nota. É só para conferir e achar a despesa certa; não muda a despesa.</Text>
        {candidatos && <Text style={styles.leitura}>Lido da nota pela leitura automática: confira cada campo antes de salvar. Nada é guardado até você tocar em Salvar.</Text>}

        <Text style={styles.label}>Estabelecimento</Text>
        <TextInput style={styles.input} value={dados.estabelecimento} onChangeText={(v) => set('estabelecimento', v)} placeholder="Ex.: Padaria Sol" maxLength={255} />

        <Text style={styles.label}>CPF ou CNPJ do emitente</Text>
        <TextInput style={styles.input} value={dados.documento} onChangeText={(v) => set('documento', v)} placeholder="Opcional" keyboardType="number-pad" maxLength={18} />
        {erroDocumento && <Text style={styles.erro}>{erroDocumento}</Text>}

        <Text style={styles.label}>Data da nota</Text>
        <View style={styles.linhaData}>
          <View style={styles.flex}>
            <DatePickerField valor={dados.dataDocumento} onSelecionar={(v) => set('dataDocumento', v)} placeholder="Sem data" />
          </View>
          {dados.dataDocumento !== '' && (
            <Pressable onPress={() => set('dataDocumento', '')}>
              <Text style={styles.remover}>Remover</Text>
            </Pressable>
          )}
        </View>

        <Text style={styles.label}>Moeda</Text>
        <View style={styles.chips}>
          {MOEDAS.map((m) => {
            const ativa = dados.moeda === m.codigo;
            return (
              <Pressable key={m.codigo} style={[styles.chip, ativa && styles.chipAtivo]} onPress={() => set('moeda', m.codigo)}>
                <Text style={[styles.chipTexto, ativa && styles.chipTextoAtivo]}>{m.simbolo}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Valor total da nota</Text>
        <CurrencyInput moeda={dados.moeda} value={dados.valor} onChange={(v) => set('valor', v)} />

        <Text style={styles.label}>Observação</Text>
        <TextInput style={styles.input} value={dados.observacao} onChangeText={(v) => set('observacao', v)} placeholder="Opcional" maxLength={500} />

        <Pressable style={[styles.botao, (salvando || !!erroDocumento) && styles.botaoDesabilitado]} onPress={salvar} disabled={salvando || !!erroDocumento}>
          {salvando ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={styles.botaoTexto}>Salvar</Text>}
        </Pressable>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  form:              { gap: 6, paddingBottom: 12 },
  flex:              { flex: 1 },
  ajuda:             { fontSize: 13, color: cores.textoSuave, marginBottom: 4 },
  leitura:           { fontSize: 13, color: cores.primaria, marginBottom: 4 },
  label:             { fontSize: 14, color: cores.textoMedio, marginTop: 10 },
  input:             { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12, fontSize: 16 },
  erro:              { fontSize: 13, color: cores.negativo },
  linhaData:         { flexDirection: 'row', alignItems: 'center', gap: 12 },
  remover:           { color: cores.negativo, fontSize: 14 },
  chips:             { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip:              { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 10, paddingHorizontal: 14 },
  chipAtivo:         { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  chipTexto:         { fontSize: 14, color: cores.textoMedio },
  chipTextoAtivo:    { color: cores.primaria, fontWeight: '600' },
  botao:             { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center', marginTop: 16 },
  botaoDesabilitado: { opacity: 0.5 },
  botaoTexto:        { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
});
