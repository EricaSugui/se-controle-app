import { moedaDaConta } from '@/src/utils/moeda';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { ExcluirImportacaoSheet } from '@/src/components/domain/ExcluirImportacaoSheet';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { escolherArquivo, type ArquivoEscolhido } from '@/src/components/ui/escolherArquivo';
import type { ErroApi } from '@/src/services/api/client';
import { getCartoesContas } from '@/src/services/api/cartoesContas';
import { getImportacoesExtrato, importarExtrato } from '@/src/services/api/importacoesExtrato';
import { esquecerRecebido, useArquivoRecebido } from '@/src/utils/arquivoRecebido';
import { notificar } from '@/src/utils/confirmar';
import { formatDate } from '@/src/utils/formatters';
import { base64DoDataUrl, lotesVisiveis, resumoDoLote, textoDoResultado, TAMANHO_MAXIMO_EXTRATO } from '@/src/utils/importacaoExtrato';
import { cores, raio } from '@/src/theme/tokens';
import type { CartaoConta, ImportacaoExtratoListada, ResumoImportacaoExtrato } from '@/src/types';

// Importar extrato (P4a): escolher a conta e o arquivo; depois, o resumo e a
// revisão. Plano: se-controle-workspace, docs/planos/importacao-extrato-p4a.md.

const ACEITAR = '.ofx,.txt,.csv,.xls,.xlsx,.ods,.pdf,application/pdf,application/vnd.oasis.opendocument.spreadsheet,text/plain,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/x-ofx';

const FORMATOS = 'Conta: Itaú em TXT (melhor), OFX ou PDF · Nubank em CSV ou OFX · BTG em Excel (.xls) · Mercado Pago em PDF. Cartão: fatura do Itaú (.xlsx ou PDF), do BTG (.xlsx, com ou sem senha, ou .ods), do Nubank (CSV ou PDF) e do Mercado Pago (PDF, com ou sem senha).';

function periodo(i: { periodo_inicio: string | null; periodo_fim: string | null }): string {
  if (!i.periodo_inicio || !i.periodo_fim) return '';
  return `${formatDate(i.periodo_inicio)} a ${formatDate(i.periodo_fim)}`;
}

export default function ImportarExtratoScreen() {
  const [contas, setContas] = useState<CartaoConta[]>([]);
  const [lotes, setLotes] = useState<ImportacaoExtratoListada[]>([]);
  const [contaId, setContaId] = useState<number | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [importando, setImportando] = useState(false);
  const [resultado, setResultado] = useState<ResumoImportacaoExtrato | null>(null);
  // arquivo com senha (PDF ou planilha): espera aqui até a pessoa digitar a senha, que
  // vai só no envio e é apagada logo depois
  const [aguardandoSenha, setAguardandoSenha] = useState<{ arquivo: ArquivoEscolhido; erro: string } | null>(null);
  const [senha, setSenha] = useState('');
  // nome do arquivo diferente do titular: o envio espera a resposta
  const [aguardandoTitular, setAguardandoTitular] = useState<{ arquivo: ArquivoEscolhido; senha: string | null; titulo: string; mensagem: string } | null>(null);
  // arquivo que chegou pelo menu de compartilhar do Android: entra no lugar do seletor
  const recebido = useArquivoRecebido();
  // importação feita na conta errada: a confirmação lista o que sai junto
  const [excluindo, setExcluindo] = useState<{ id: number; titulo: string } | null>(null);
  const [excluida, setExcluida] = useState<string | null>(null);

  const carregar = useCallback(() => {
    setCarregando(true);
    Promise.all([getCartoesContas(true), getImportacoesExtrato()])
      .then(([todas, importacoes]) => {
        // extrato de conta corrente ou fatura de cartão, de quem é titular ou gerencia
        const minhas = todas.filter(
          (c) => (c.tipo === 'debito' || c.tipo === 'credito') && moedaDaConta(c) === 'BRL' && (c.papel === 'titular' || c.papel === 'gestor')
        );
        setContas(minhas);
        setLotes(importacoes);
        setContaId((atual) => atual ?? (minhas.length === 1 ? minhas[0].id : null));
      })
      .catch((e: Error) => notificar('Erro', e.message))
      .finally(() => setCarregando(false));
  }, []);

  useFocusEffect(
    useCallback(() => {
      setResultado(null);
      setExcluida(null);
      carregar();
    }, [carregar])
  );

  async function importar() {
    if (contaId == null) return;
    // no app, qualquer arquivo: o Android não reconhece o tipo de um .ofx; o back detecta pelo conteúdo
    const arquivo = await escolherArquivo(ACEITAR, { tiposNoApp: ['*/*'], recebido }).catch((e: Error) => {
      notificar('Erro', e.message);
      return null;
    });
    if (recebido) esquecerRecebido();
    if (!arquivo) return;
    setAguardandoTitular(null);
    setAguardandoSenha(null);
    setResultado(null);
    setExcluida(null);
    if (arquivo.tamanho > TAMANHO_MAXIMO_EXTRATO) {
      notificar('Arquivo grande demais', 'O arquivo passa de 1 MB. Exporte um período menor.');
      return;
    }
    await enviar(arquivo, null);
  }

  async function enviar(arquivo: ArquivoEscolhido, senhaDoArquivo: string | null, confirmarTitular = false) {
    if (contaId == null) return;
    setImportando(true);
    try {
      const resumo = await importarExtrato({
        cartao_conta_id: contaId,
        conteudo_base64: base64DoDataUrl(arquivo.dataUrl),
        senha: senhaDoArquivo,
        ...(confirmarTitular ? { confirmar_titular: true } : {}),
      });
      setAguardandoSenha(null);
      setAguardandoTitular(null);
      setResultado(resumo);
      carregar();
    } catch (e: unknown) {
      const erro = e as ErroApi;
      if (erro.codigo === 'pdf_com_senha' || erro.codigo === 'senha_incorreta') {
        setAguardandoSenha({ arquivo, erro: erro.message });
      } else if (erro.codigo === 'titular_diferente') {
        setAguardandoSenha(null);
        setAguardandoTitular({ arquivo, senha: senhaDoArquivo, titulo: erro.titulo ?? 'O arquivo é desta conta?', mensagem: erro.message });
      } else {
        setAguardandoSenha(null);
        setAguardandoTitular(null);
        notificar('Não conseguimos importar', erro.message);
      }
    } finally {
      setSenha('');
      setImportando(false);
    }
  }

  function revisar(id: number) {
    router.push({ pathname: '/(app)/mais/importar-extrato/[id]', params: { id } });
  }

  if (carregando && lotes.length === 0 && contas.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const visiveis = lotesVisiveis(lotes);

  const cabecalho = (
    <View style={styles.cabecalho}>
      <Text style={styles.titulo}>Importar extrato</Text>
      <Text style={styles.ajuda}>
        O Tenência lê o extrato da conta e você decide o que cada movimento é. Nada é lançado sem você confirmar,
        e importar de novo um período não duplica nada.
      </Text>

      {contas.length === 0 ? (
        <Text style={styles.aviso}>
          Cadastre a conta corrente em Mais → Cartões e contas. Dá para importar das contas em que você é titular ou
          que gerencia.
        </Text>
      ) : (
        <>
          <Text style={styles.label}>De qual conta ou cartão é o arquivo?</Text>
          <View style={styles.opcoes}>
            {contas.map((c) => (
              <Pressable key={c.id} style={[styles.opcao, contaId === c.id && styles.opcaoAtiva]} onPress={() => { setContaId(c.id); setAguardandoTitular(null); }}>
                <Text style={[styles.opcaoTexto, contaId === c.id && styles.opcaoTextoAtivo]}>
                  {c.nome}
                  {c.tipo === 'credito' ? ' · cartão' : ''}
                  {c.papel === 'gestor' ? ' (você gerencia)' : ''}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.formatos}>{FORMATOS}</Text>
          {recebido && (
            <View style={styles.recebido}>
              <Text style={[styles.resultadoTexto, { flex: 1 }]}>Arquivo recebido: {recebido.nome}</Text>
              <Pressable onPress={esquecerRecebido}>
                <Text style={styles.cancelar}>Escolher outro</Text>
              </Pressable>
            </View>
          )}
          <Pressable
            style={[styles.botao, (contaId == null || importando) && styles.botaoDesabilitado]}
            onPress={importar}
            disabled={contaId == null || importando}
          >
            {importando ? <ActivityIndicator color="#fff" /> : <Text style={styles.botaoTexto}>{recebido ? 'Importar o arquivo recebido' : 'Escolher arquivo e importar'}</Text>}
          </Pressable>
        </>
      )}

      {aguardandoSenha && (
        <View style={styles.senhaBloco}>
          <Text style={styles.resultadoTexto}>{aguardandoSenha.erro}</Text>
          <Text style={styles.formatos}>{aguardandoSenha.arquivo.nome} · a senha é usada só para abrir o arquivo e não fica guardada.</Text>
          <TextInput
            style={styles.input}
            value={senha}
            onChangeText={setSenha}
            placeholder="Senha do arquivo"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="off"
            onSubmitEditing={() => senha && enviar(aguardandoSenha.arquivo, senha)}
          />
          <View style={styles.linhaBotoes}>
            <Pressable
              style={[styles.botao, { flex: 1 }, (!senha || importando) && styles.botaoDesabilitado]}
              onPress={() => enviar(aguardandoSenha.arquivo, senha)}
              disabled={!senha || importando}
            >
              {importando ? <ActivityIndicator color="#fff" /> : <Text style={styles.botaoTexto}>Abrir e importar</Text>}
            </Pressable>
            <Pressable onPress={() => { setAguardandoSenha(null); setSenha(''); }}>
              <Text style={styles.cancelar}>Cancelar</Text>
            </Pressable>
          </View>
        </View>
      )}

      {aguardandoTitular && (
        <View style={styles.senhaBloco}>
          <Text style={styles.resultadoTitulo}>{aguardandoTitular.titulo}</Text>
          <Text style={styles.resultadoTexto}>{aguardandoTitular.mensagem}</Text>
          <Text style={styles.formatos}>{aguardandoTitular.arquivo.nome} · nada foi gravado.</Text>
          <View style={styles.linhaBotoes}>
            <Pressable
              style={[styles.botao, { flex: 1 }, importando && styles.botaoDesabilitado]}
              onPress={() => enviar(aguardandoTitular.arquivo, aguardandoTitular.senha, true)}
              disabled={importando}
            >
              {importando ? <ActivityIndicator color="#fff" /> : <Text style={styles.botaoTexto}>Importar mesmo assim</Text>}
            </Pressable>
            <Pressable onPress={() => setAguardandoTitular(null)}>
              <Text style={styles.cancelar}>Não importar</Text>
            </Pressable>
          </View>
        </View>
      )}

      {resultado && (
        <View style={styles.resultado}>
          <Text style={styles.resultadoTitulo}>{textoDoResultado(resultado.importacao).titulo}</Text>
          <Text style={styles.resultadoTexto}>{resumoDoLote(resultado.importacao)}</Text>
          {resultado.avisos.map((a) => (
            <Text key={a} style={styles.aviso}>{a}</Text>
          ))}
          {resultado.importacao.total_ilegiveis > 0 && (
            <Text style={styles.aviso}>
              Algumas linhas do arquivo não puderam ser lidas. O restante foi importado e está pronto para revisar.
            </Text>
          )}
          <Pressable style={styles.botao} onPress={() => revisar(resultado.importacao.id)}>
            <Text style={styles.botaoTexto}>{textoDoResultado(resultado.importacao).botao}</Text>
          </Pressable>
        </View>
      )}

      {excluida && (
        <View style={styles.resultado}>
          <Text style={styles.resultadoTexto}>{excluida}</Text>
        </View>
      )}

      {visiveis.length > 0 && <Text style={styles.secao}>Importações</Text>}
    </View>
  );

  return (
    <FlatList
      data={visiveis}
      keyExtractor={(l) => String(l.id)}
      contentContainerStyle={styles.lista}
      ListHeaderComponent={cabecalho}
      ListEmptyComponent={
        visiveis.length === 0 ? <EmptyState titulo="Nenhuma importação ainda" descricao="Escolha a conta e o arquivo exportado do banco." /> : null
      }
      renderItem={({ item }) => {
        const titulo = `${item.conta_nome}${
          item.fatura_vencimento
            ? ` · fatura com vencimento em ${formatDate(item.fatura_vencimento)}`
            : periodo(item) ? ` · ${periodo(item)}` : ''
        }`;
        return (
          <Pressable style={styles.lote} onPress={() => revisar(item.id)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.loteNome}>{titulo}</Text>
              <Text style={styles.loteDetalhe}>{resumoDoLote(item)}</Text>
            </View>
            <View style={styles.loteLado}>
              <Text style={item.pendentes > 0 ? styles.pendentes : styles.tudoCerto}>
                {item.pendentes > 0 ? `${item.pendentes} para revisar` : 'Tudo revisado'}
              </Text>
              <Pressable
                hitSlop={8}
                onPress={() => { setExcluida(null); setExcluindo({ id: item.id, titulo }); }}
                accessibilityRole="button"
                accessibilityLabel={`Excluir a importação ${titulo}`}
              >
                <Text style={styles.excluir}>Excluir</Text>
              </Pressable>
            </View>
          </Pressable>
        );
      }}
      ListFooterComponent={
        <ExcluirImportacaoSheet
          importacao={excluindo}
          onFechar={() => setExcluindo(null)}
          onExcluida={(texto) => {
            setExcluindo(null);
            setExcluida(texto);
            carregar();
          }}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  center:            { flex: 1, alignItems: 'center', justifyContent: 'center' },
  lista:             { padding: 16, gap: 8, flexGrow: 1, maxWidth: 900, width: '100%', alignSelf: 'center' },
  cabecalho:         { gap: 8, marginBottom: 8 },
  titulo:            { fontSize: 20, fontWeight: 'bold' },
  ajuda:             { fontSize: 14, color: cores.textoMedio },
  aviso:             { fontSize: 13, color: cores.alerta, backgroundColor: cores.alertaSuave, borderRadius: raio.md, padding: 10 },
  label:             { fontSize: 14, color: cores.textoMedio, marginTop: 8 },
  formatos:          { fontSize: 12, color: cores.textoSuave },
  opcoes:            { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opcao:             { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 10, paddingHorizontal: 14 },
  opcaoAtiva:        { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  opcaoTexto:        { fontSize: 14, color: cores.textoMedio },
  opcaoTextoAtivo:   { color: cores.primaria, fontWeight: '600' },
  botao:             { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center', marginTop: 8 },
  botaoDesabilitado: { opacity: 0.5 },
  botaoTexto:        { color: '#fff', fontWeight: '600', fontSize: 15 },
  recebido: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 8 },
  senhaBloco:        { backgroundColor: cores.alertaSuave, borderRadius: raio.md, padding: 14, gap: 8, marginTop: 8 },
  input:             { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12, fontSize: 15, backgroundColor: cores.fundo },
  linhaBotoes:       { flexDirection: 'row', alignItems: 'center', gap: 16 },
  cancelar:          { color: cores.textoMedio, fontSize: 14, marginTop: 8 },
  resultado:         { backgroundColor: cores.positivoSuave, borderRadius: raio.md, padding: 14, gap: 6, marginTop: 8 },
  resultadoTitulo:   { fontSize: 15, fontWeight: '600', color: cores.positivo },
  resultadoTexto:    { fontSize: 14, color: cores.textoForte },
  secao:             { fontSize: 15, fontWeight: '600', marginTop: 16 },
  lote:              { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 14 },
  loteNome:          { fontSize: 15, fontWeight: '500' },
  loteDetalhe:       { fontSize: 12, color: cores.textoSuave, marginTop: 2 },
  pendentes:         { fontSize: 13, color: cores.primaria, fontWeight: '600' },
  tudoCerto:         { fontSize: 13, color: cores.positivo },
  loteLado:          { alignItems: 'flex-end', gap: 8 },
  excluir:           { fontSize: 13, color: cores.negativo },
});
