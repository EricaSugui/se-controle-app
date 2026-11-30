import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { baixarPacoteFiscal } from '@/src/services/api/fiscal';
import { salvarArquivoRelatorio } from '@/src/utils/arquivoRelatorio';
import { notificar } from '@/src/utils/confirmar';
import { avisoDoPacote, periodoDoAno } from '@/src/utils/fiscal';
import { cores, raio } from '@/src/theme/tokens';

type Props = {
  casaId: number;
  ano: number;
  /** Só as despesas deste beneficiário; omitido, todos. */
  beneficiarioId?: number;
  beneficiarioNome?: string;
  resumo: { pendentes: number; dedutiveis: number };
};

/**
 * Pacote para o contador (C4c): os comprovantes das despesas marcadas como
 * dedutíveis no ano, em pastas por beneficiário e natureza, mais resumo,
 * prestadores (CPF/CNPJ), índice e um LEIA-ME. Não calcula limite de dedução
 * nem gera o arquivo da Receita.
 */
export function PacoteFiscal({ casaId, ano, beneficiarioId, beneficiarioNome, resumo }: Props) {
  const [baixando, setBaixando] = useState(false);
  const aviso = avisoDoPacote(resumo);
  const semDedutiveis = resumo.dedutiveis === 0;

  async function baixar() {
    setBaixando(true);
    try {
      const { de, ate } = periodoDoAno(ano);
      const arquivo = await baixarPacoteFiscal(casaId, de, ate, beneficiarioId);
      await salvarArquivoRelatorio(arquivo, 'zip', 'application/zip', 'imposto-de-renda');
    } catch (e: unknown) {
      notificar('Não foi possível gerar o pacote', (e as Error).message);
    } finally {
      setBaixando(false);
    }
  }

  return (
    <View style={styles.secao}>
      <Text style={styles.titulo}>Pacote para o contador</Text>
      <Text style={styles.ajuda}>
        Os comprovantes das despesas dedutíveis de {ano}{beneficiarioNome ? ` (${beneficiarioNome})` : ''}, em pastas por beneficiário e natureza, com
        resumo, lista de prestadores (CPF/CNPJ), índice e um LEIA-ME. O valor e o período são os das despesas lançadas; o pacote não calcula limites de
        dedução nem gera o arquivo da Receita.
      </Text>
      {aviso && <Text style={styles.aviso}>{aviso}</Text>}

      <Pressable style={[styles.botao, (baixando || semDedutiveis) && styles.desabilitado]} onPress={baixar} disabled={baixando || semDedutiveis}>
        {baixando ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={styles.botaoTexto}>Baixar pacote (ZIP)</Text>}
      </Pressable>
      <Text style={styles.privacidade}>O pacote tem CPF e dados pessoais. Envie só a quem precisa (o contador).</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  secao:        { gap: 10, marginTop: 24, paddingTop: 20, borderTopWidth: 1, borderTopColor: cores.bordaSuave },
  titulo:       { fontSize: 14, fontWeight: '600', color: cores.textoMedio, textTransform: 'uppercase', letterSpacing: 0.5 },
  ajuda:        { fontSize: 13, color: cores.textoMedio },
  aviso:        { fontSize: 13, color: cores.alerta },
  botao:        { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center' },
  desabilitado: { opacity: 0.5 },
  botaoTexto:   { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
  privacidade:  { fontSize: 12, color: cores.textoSuave },
});
