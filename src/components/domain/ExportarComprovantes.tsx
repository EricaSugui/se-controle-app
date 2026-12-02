import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { DatePickerField } from '@/src/components/ui/DatePickerField';
import { baixarPacoteDeComprovantes, getEtiquetasUsadas } from '@/src/services/api/comprovantes';
import { salvarArquivoRelatorio } from '@/src/utils/arquivoRelatorio';
import { notificar } from '@/src/utils/confirmar';
import { erroDoPeriodo, periodosRapidos } from '@/src/utils/comprovantes';
import { cores, raio } from '@/src/theme/tokens';

function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Pacote para o contador (C3): ZIP com os arquivos originais dos comprovantes
 * da casa no período e um índice em planilha que liga cada arquivo à despesa.
 */
export function ExportarComprovantes({ casaId, semTitulo = false }: { casaId: number; semTitulo?: boolean }) {
  const atalhos = periodosRapidos(hojeISO());
  const [de, setDe] = useState(atalhos[2].de); // este ano
  const [ate, setAte] = useState(atalhos[2].ate);
  const [baixando, setBaixando] = useState(false);
  const [incluirArquivados, setIncluirArquivados] = useState(false);
  const [usadas, setUsadas] = useState<{ etiqueta: string; total: number }[]>([]);
  const [escolhidas, setEscolhidas] = useState<string[]>([]);
  const [organizarEmPastas, setOrganizarEmPastas] = useState(true);

  useEffect(() => {
    setEscolhidas([]);
    getEtiquetasUsadas({ casaId }).then(setUsadas).catch(() => setUsadas([]));
  }, [casaId]);
  const erro = erroDoPeriodo(de, ate);

  async function baixar() {
    if (erro) return;
    setBaixando(true);
    try {
      const arquivo = await baixarPacoteDeComprovantes(casaId, de, ate, { incluirArquivados, etiquetas: escolhidas, pastas: organizarEmPastas });
      await salvarArquivoRelatorio(arquivo, 'zip', 'application/zip', 'comprovantes');
    } catch (e: unknown) {
      // período sem comprovantes (404) ou grande demais (413) chegam aqui com a mensagem do servidor
      notificar('Não foi possível gerar o pacote', (e as Error).message);
    } finally {
      setBaixando(false);
    }
  }

  return (
    <View style={semTitulo ? styles.semMoldura : styles.secao}>
      {!semTitulo && <Text style={styles.titulo}>Exportar para o contador</Text>}
      <Text style={styles.ajuda}>
        Um ZIP com os arquivos originais dos comprovantes da casa e uma planilha (indice.csv) que liga cada arquivo à despesa:
        data, estabelecimento, valores e categoria. O período vale pela data da despesa.
      </Text>

      <View style={styles.atalhos}>
        {atalhos.map((a) => {
          const ativo = a.de === de && a.ate === ate;
          return (
            <Pressable key={a.rotulo} style={[styles.chip, ativo && styles.chipAtivo]} onPress={() => { setDe(a.de); setAte(a.ate); }}>
              <Text style={[styles.chipTexto, ativo && styles.chipTextoAtivo]}>{a.rotulo}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.datas}>
        <View style={styles.data}>
          <Text style={styles.label}>De</Text>
          <DatePickerField valor={de} onSelecionar={setDe} />
        </View>
        <View style={styles.data}>
          <Text style={styles.label}>Até</Text>
          <DatePickerField valor={ate} onSelecionar={setAte} />
        </View>
      </View>
      {erro && <Text style={styles.erro}>{erro}</Text>}

      {usadas.length > 0 && (
        <>
          <Text style={styles.label}>Só as etiquetas (deixe vazio para levar tudo)</Text>
          <View style={styles.atalhos}>
            {usadas.map((u) => {
              const ativa = escolhidas.includes(u.etiqueta);
              return (
                <Pressable key={u.etiqueta} style={[styles.chip, ativa && styles.chipAtivo]} onPress={() => setEscolhidas((e) => (ativa ? e.filter((x) => x !== u.etiqueta) : [...e, u.etiqueta]))}>
                  <Text style={[styles.chipTexto, ativa && styles.chipTextoAtivo]}>{`${u.etiqueta} (${u.total})`}</Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable style={styles.opcao} onPress={() => setOrganizarEmPastas((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: organizarEmPastas }}>
            <Text style={styles.opcaoCaixa}>{organizarEmPastas ? '☑' : '☐'}</Text>
            <Text style={styles.opcaoTexto}>Organizar em pastas por etiqueta (nota com duas etiquetas vai nas duas pastas; sem etiqueta, em "Sem etiqueta")</Text>
          </Pressable>
        </>
      )}

      <Pressable style={styles.opcao} onPress={() => setIncluirArquivados((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: incluirArquivados }}>
        <Text style={styles.opcaoCaixa}>{incluirArquivados ? '☑' : '☐'}</Text>
        <Text style={styles.opcaoTexto}>Incluir arquivados (a planilha marca quais são)</Text>
      </Pressable>

      <Pressable style={[styles.botao, (baixando || !!erro) && styles.desabilitado]} onPress={baixar} disabled={baixando || !!erro}>
        {baixando ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={styles.botaoTexto}>Baixar pacote (ZIP)</Text>}
      </Pressable>
      <Text style={styles.aviso}>O pacote tem dados pessoais. Envie só a quem precisa (o contador).</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  secao:          { gap: 10, marginTop: 24, paddingTop: 20, borderTopWidth: 1, borderTopColor: cores.bordaSuave },
  semMoldura:     { gap: 10 },
  titulo:         { fontSize: 14, fontWeight: '600', color: cores.textoMedio, textTransform: 'uppercase', letterSpacing: 0.5 },
  ajuda:          { fontSize: 13, color: cores.textoMedio },
  atalhos:        { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip:           { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 12 },
  chipAtivo:      { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  chipTexto:      { fontSize: 13, color: cores.textoMedio },
  chipTextoAtivo: { color: cores.primaria, fontWeight: '600' },
  datas:          { flexDirection: 'row', gap: 12 },
  data:           { flex: 1, gap: 4 },
  label:          { fontSize: 13, color: cores.textoMedio },
  erro:           { fontSize: 13, color: cores.negativo },
  opcao:          { flexDirection: 'row', alignItems: 'center', gap: 8 },
  opcaoCaixa:     { fontSize: 18, color: cores.primaria },
  opcaoTexto:     { fontSize: 13, color: cores.textoMedio, flex: 1 },
  botao:          { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center' },
  desabilitado:   { opacity: 0.5 },
  botaoTexto:     { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
  aviso:          { fontSize: 12, color: cores.textoSuave },
});
