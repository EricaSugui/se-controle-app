import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CurrencyInput } from '@/src/components/ui/CurrencyInput';
import { DatePickerField } from '@/src/components/ui/DatePickerField';
import { Sheet } from '@/src/components/ui/Sheet';
import { atualizarComprovante, descartarLeituraDoComprovante } from '@/src/services/api/comprovantes';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { dadosDaNota, dadosParaApi, type DadosDaNota, type MoedaDaNota } from '@/src/utils/comprovantes';
import { MOEDAS_ESTRANGEIRAS } from '@/src/utils/moeda';
import { cores, raio } from '@/src/theme/tokens';
import type { Comprovante } from '@/src/types';

type Props = {
  visivel: boolean;
  comprovante: Comprovante;
  /** Com o comprovante já atualizado. */
  onSalvo: (atualizado: Comprovante) => void;
  /** Depois de descartar o que a leitura preencheu. */
  onDescartado: () => void;
  /** Cancelar, conferir depois ou fechar a janela: nada muda. */
  onFechar: () => void;
};

const MOEDAS: { codigo: MoedaDaNota; simbolo: string }[] = [{ codigo: 'BRL', simbolo: 'R$' }, ...MOEDAS_ESTRANGEIRAS];

/**
 * "Dados da nota": o que a nota diz (estabelecimento, data, valor e moeda,
 * observação). Fica separado da despesa: serve para conferir, sugerir a despesa
 * que combina e exportar.
 *
 * Depois de uma leitura automática, os dados já estão salvos e "a conferir":
 * "Está certo (salvar)" confirma, "Conferir depois" deixa como veio e
 * "Descartar leitura" apaga o que ela preencheu. Sem leitura: salvar ou cancelar.
 */
export function EditarDadosDaNotaSheet({ visivel, comprovante, onSalvo, onDescartado, onFechar }: Props) {
  const [dados, setDados] = useState<DadosDaNota>(() => dadosDaNota(comprovante));
  const [salvando, setSalvando] = useState(false);
  const aConferir = comprovante.leitura_a_conferir === true;

  // reabrir (ou trocar de comprovante) recomeça do que está guardado
  useEffect(() => {
    if (visivel) setDados(dadosDaNota(comprovante));
  }, [visivel, comprovante]);

  const set = <K extends keyof DadosDaNota>(campo: K, valor: DadosDaNota[K]) => setDados((d) => ({ ...d, [campo]: valor }));

  async function salvar() {
    setSalvando(true);
    try {
      onSalvo(await atualizarComprovante(comprovante.id, dadosParaApi(dados)));
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  function descartar() {
    confirmar(
      {
        titulo: 'Descartar a leitura?',
        mensagem: 'Os campos que a leitura preencheu serão apagados. Esta nota não pode ser lida de novo; você pode preencher à mão.',
        textoConfirmar: 'Descartar',
      },
      async () => {
        setSalvando(true);
        try {
          await descartarLeituraDoComprovante(comprovante.id);
          onDescartado();
        } catch (e: unknown) {
          notificar('Erro', (e as Error).message);
        } finally {
          setSalvando(false);
        }
      }
    );
  }

  return (
    <Sheet visivel={visivel} titulo="Dados da nota" onFechar={onFechar}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
        {aConferir ? (
          <Text style={styles.leitura}>Lido automaticamente e já salvo. Confira cada campo.</Text>
        ) : (
          <Text style={styles.ajuda}>O que está escrito na nota. É só para conferir e achar a despesa certa; não muda a despesa.</Text>
        )}

        <Text style={styles.label}>Estabelecimento</Text>
        <TextInput style={styles.input} value={dados.estabelecimento} onChangeText={(v) => set('estabelecimento', v)} placeholder="Ex.: Padaria Sol" maxLength={255} />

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

        <Pressable style={[styles.botao, salvando && styles.botaoDesabilitado]} onPress={salvar} disabled={salvando}>
          {salvando ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={styles.botaoTexto}>{aConferir ? 'Está certo (salvar)' : 'Salvar'}</Text>}
        </Pressable>
        <View style={styles.secundarios}>
          <Pressable onPress={onFechar} disabled={salvando} accessibilityRole="button">
            <Text style={styles.secundario}>{aConferir ? 'Conferir depois' : 'Cancelar'}</Text>
          </Pressable>
          {aConferir && (
            <Pressable onPress={descartar} disabled={salvando} accessibilityRole="button">
              <Text style={styles.perigo}>Descartar leitura</Text>
            </Pressable>
          )}
        </View>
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
  secundarios:       { flexDirection: 'row', justifyContent: 'center', gap: 32, paddingVertical: 8 },
  secundario:        { color: cores.primaria, fontSize: 15, fontWeight: '600' },
  perigo:            { color: cores.negativo, fontSize: 15, fontWeight: '600' },
});
