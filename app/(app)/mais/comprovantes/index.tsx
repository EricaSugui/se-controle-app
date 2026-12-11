import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, type Href } from 'expo-router';
import { BotoesAnexarComprovante } from '@/src/components/domain/BotoesAnexarComprovante';
import { ComprovanteLinha } from '@/src/components/domain/ComprovanteLinha';
import { EscolherDespesaSheet } from '@/src/components/domain/EscolherDespesaSheet';
import { ExportarComprovantes } from '@/src/components/domain/ExportarComprovantes';
import { PreferenciaDeComprovantes } from '@/src/components/domain/PreferenciaDeComprovantes';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { SecaoRecolhivel } from '@/src/components/ui/SecaoRecolhivel';
import { SeletorDeCasa } from '@/src/components/ui/SeletorDeCasa';
import { useBreakpoint } from '@/src/hooks/useBreakpoint';
import { useEnvioComprovante } from '@/src/hooks/useEnvioComprovante';
import { ComprovanteRepetidoSheet } from '@/src/components/domain/ComprovanteRepetidoSheet';
import { RecorteDaFoto } from '@/src/components/domain/RecorteDaFoto';
import { getDashboard } from '@/src/services/api/dashboard';
import { getComprovantes, getEtiquetasUsadas, ligarComprovante } from '@/src/services/api/comprovantes';
import { casaInicial, soEspacoPessoal } from '@/src/utils/casas';
import { comQuantidade, legendaDaDespesa, primeiro, selosDaCaixa, selosDeLeitura } from '@/src/utils/comprovantes';
import { useAuth } from '@/src/context/AuthContext';
import { competenciaAtual } from '@/src/utils/competencia';
import { esquecerRecebido, useArquivoRecebido } from '@/src/utils/arquivoRecebido';
import { notificar } from '@/src/utils/confirmar';
import { cores, raio } from '@/src/theme/tokens';
import type { CasaDashboard, Comprovante } from '@/src/types';

// Caixa de entrada de comprovantes (P3, C1): as notas guardadas que ainda não
// foram ligadas a uma despesa. Plano: se-controle-workspace,
// docs/planos/comprovantes.md, seção 8.

export default function ComprovantesScreen() {
  const { user } = useAuth();
  const { compacto } = useBreakpoint();
  // no celular as seções começam fechadas; na tela larga, estas três ficam sempre abertas
  const [verCaixa, setVerCaixa] = useState(false);
  const [verEtiquetas, setVerEtiquetas] = useState(false);
  const [verExportar, setVerExportar] = useState(false);
  const [preferencia, setPreferencia] = useState(0);
  // o que acabou de ser ligado a uma despesa: vai para o topo dos ligados, e a tela rola até lá
  const [ligadoAgora, setLigadoAgora] = useState<number | null>(null);
  const rolagem = useRef<ScrollView>(null);
  const alturaDosLigados = useRef(0);
  const faltaRolar = useRef(false);
  const [casas, setCasas] = useState<CasaDashboard[]>([]);
  const [casaId, setCasaId] = useState<number | null>(null);
  const [lista, setLista] = useState<Comprovante[] | null>(null);
  const [indisponivel, setIndisponivel] = useState(false);
  const [ligando, setLigando] = useState<number | null>(null);
  const [ligados, setLigados] = useState<Comprovante[] | null>(null);
  const [verLigados, setVerLigados] = useState(false);
  const [arquivados, setArquivados] = useState<Comprovante[] | null>(null);
  const [verArquivados, setVerArquivados] = useState(false);
  // por etiqueta: todas as notas da etiqueta escolhida, ligadas a uma despesa ou não
  const [etiquetasUsadas, setEtiquetasUsadas] = useState<{ etiqueta: string; total: number }[]>([]);
  const [etiquetaEscolhida, setEtiquetaEscolhida] = useState<string | null>(null);
  const [dasEtiquetas, setDasEtiquetas] = useState<Comprovante[] | null>(null);

  const carregar = useCallback(
    (casa: number) => {
      getComprovantes({ casaId: casa, caixa: true })
        .then((l) => {
          setLista(l);
          setIndisponivel(false);
        })
        .catch((e: Error & { status?: number }) => {
          if (e.status === 503) setIndisponivel(true);
          else notificar('Erro', e.message);
          setLista([]);
        });
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      getDashboard(competenciaAtual())
        .then((d) => {
          setCasas(d.casas);
          setCasaId((atual) => atual ?? casaInicial(d.casas, user?.casa_principal_id));
        })
        .catch((e: Error) => notificar('Erro', e.message));
    }, [user?.casa_principal_id])
  );

  useFocusEffect(
    useCallback(() => {
      if (casaId == null) return;
      setLista(null);
      carregar(casaId);
    }, [casaId, carregar])
  );

  const carregarLigados = useCallback((casa: number) => {
    getComprovantes({ casaId: casa, ligados: true })
      .then(setLigados)
      .catch(() => setLigados([]));
  }, []);

  const carregarArquivados = useCallback((casa: number) => {
    getComprovantes({ casaId: casa, inativos: true })
      .then((l) => setArquivados(l.filter((c) => !c.ativo && !c.privado_de_outro)))
      .catch(() => setArquivados([]));
  }, []);

  const carregarEtiquetas = useCallback((casa: number, escolhida: string | null) => {
    getEtiquetasUsadas({ casaId: casa, soAtivos: true }).then(setEtiquetasUsadas).catch(() => setEtiquetasUsadas([]));
    if (escolhida) getComprovantes({ casaId: casa, etiqueta: escolhida }).then(setDasEtiquetas).catch(() => setDasEtiquetas([]));
  }, []);

  const recarregar = useCallback(() => {
    if (casaId == null) return;
    carregar(casaId);
    carregarLigados(casaId);
    carregarArquivados(casaId);
    carregarEtiquetas(casaId, etiquetaEscolhida);
  }, [casaId, carregar, carregarLigados, carregarArquivados, carregarEtiquetas, etiquetaEscolhida]);

  useEffect(() => {
    if (casaId == null) return;
    setDasEtiquetas(null);
    carregarEtiquetas(casaId, etiquetaEscolhida);
  }, [casaId, etiquetaEscolhida, carregarEtiquetas]);

  // ligados e arquivados vêm junto com a tela (a quantidade e o selo aparecem com a seção fechada);
  // ao trocar de casa, nada da anterior fica na tela
  useEffect(() => {
    setLigados(null);
    setArquivados(null);
    setEtiquetaEscolhida(null);
  }, [casaId]);
  useFocusEffect(
    useCallback(() => {
      if (casaId == null) return;
      carregarLigados(casaId);
      carregarArquivados(casaId);
    }, [casaId, carregarLigados, carregarArquivados])
  );

  // depois de um envio a caixa abre sozinha, para a pessoa ver que o arquivo entrou
  const aposEnvio = useCallback(() => {
    setVerCaixa(true);
    recarregar();
  }, [recarregar]);

  const { enviando, anexar, pergunta, recorte } = useEnvioComprovante(casaId, null, aposEnvio);
  // arquivo que chegou pelo menu de compartilhar do Android
  const recebido = useArquivoRecebido();
  async function guardarRecebido() {
    if (!recebido) return;
    await anexar(false, recebido);
    esquecerRecebido();
  }

  const aposLigar = useCallback(
    (id: number) => {
      setLigadoAgora(id);
      setVerLigados(true);
      faltaRolar.current = true;
      recarregar();
    },
    [recarregar]
  );

  useEffect(() => setLigadoAgora(null), [casaId]);

  // só rola quando a lista nova já traz o que foi ligado
  useEffect(() => {
    if (!faltaRolar.current || !ligados?.some((c) => c.id === ligadoAgora)) return;
    faltaRolar.current = false;
    const espera = setTimeout(() => rolagem.current?.scrollTo({ y: alturaDosLigados.current, animated: true }), 150);
    return () => clearTimeout(espera);
  }, [ligados, ligadoAgora]);

  async function ligar(compraId: number) {
    const id = ligando;
    setLigando(null);
    if (id == null) return;
    try {
      await ligarComprovante(id, compraId);
      aposLigar(id);
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    }
  }

  if (indisponivel) {
    return (
      <View style={styles.centro}>
        <EmptyState titulo="Comprovantes indisponíveis" descricao="Este ambiente não guarda comprovantes." />
      </View>
    );
  }

  return (
    <ScrollView ref={rolagem} contentContainerStyle={styles.container}>
      <Text style={styles.intro}>
        Guarde a nota (foto ou PDF) e ligue a uma despesa. Por padrão, só quem enviou vê o arquivo; você pode compartilhar com a casa.
        O que você enviou é seu: está em Mais → Meus comprovantes, mesmo que você saia da casa.
        Os arquivos ficam guardados por até 5 anos depois do fim do ano da despesa e depois são apagados (a despesa continua). Você pode arquivar (sai da lista, o arquivo fica guardado) ou apagar para sempre o que enviou, quando quiser.
      </Text>

      {!soEspacoPessoal(casas) && <SeletorDeCasa casas={casas} valor={casaId} onChange={setCasaId} />}

      {casaId != null && <PreferenciaDeComprovantes casaId={casaId} aoMudar={() => setPreferencia((v) => v + 1)} />}

      {/* a chave faz o aviso do envio acompanhar a preferência recém-mudada */}
      {recebido && casaId != null && (
        <View style={styles.recebido}>
          <Text style={styles.legenda}>Arquivo recebido: {recebido.nome}</Text>
          <Pressable style={[styles.botaoRecebido, enviando && { opacity: 0.5 }]} disabled={enviando} onPress={guardarRecebido}>
            <Text style={styles.botaoRecebidoTexto}>Guardar nesta casa</Text>
          </Pressable>
          <Pressable onPress={esquecerRecebido}>
            <Text style={styles.link}>Não usar este arquivo</Text>
          </Pressable>
        </View>
      )}

      <BotoesAnexarComprovante key={preferencia} casaId={casaId} enviando={enviando} onAnexar={anexar} />
      <RecorteDaFoto pedido={recorte} />
      <ComprovanteRepetidoSheet pergunta={pergunta} />

      <SecaoRecolhivel
        titulo={comQuantidade('Caixa de entrada', lista?.length === 0 ? 0 : null)}
        selos={selosDaCaixa(lista)}
        recolhivel={compacto}
        aberta={verCaixa}
        onAlternar={() => setVerCaixa((v) => !v)}
      >
        {lista == null ? (
          <ActivityIndicator />
        ) : lista.length === 0 ? (
          <Text style={styles.vazio}>Nada esperando. Os comprovantes sem despesa aparecem aqui.</Text>
        ) : (
          lista.map((c) => (
            <ComprovanteLinha
              key={c.id}
              comprovante={c}
              acaoDeLigacao={{ texto: 'Ligar a uma despesa', aoPressionar: () => setLigando(c.id) }}
              aoMudar={recarregar}
              aoLigar={aposLigar}
            />
          ))
        )}
      </SecaoRecolhivel>

      <View style={styles.bloco} onLayout={(e) => { alturaDosLigados.current = e.nativeEvent.layout.y; }}>
      <SecaoRecolhivel
        titulo={comQuantidade('Ligados a despesas', ligados?.length)}
        selos={selosDeLeitura(ligados)}
        aberta={verLigados}
        onAlternar={() => setVerLigados((v) => !v)}
      >
        {ligados == null ? (
          <ActivityIndicator />
        ) : ligados.length === 0 ? (
          <Text style={styles.vazio}>Nenhum comprovante ligado a uma despesa nesta casa.</Text>
        ) : (
          primeiro(ligados, ligadoAgora).map((c) => (
            <View key={c.id} style={styles.ligado}>
              <Text style={styles.legenda}>
                {c.id === ligadoAgora && <Text style={styles.agora}>Ligado agora · </Text>}
                {legendaDaDespesa(c)}
              </Text>
              <ComprovanteLinha comprovante={c} aoMudar={recarregar} />
            </View>
          ))
        )}
      </SecaoRecolhivel>
      </View>

      {etiquetasUsadas.length > 0 && (
        <SecaoRecolhivel titulo={comQuantidade('Por etiqueta', etiquetasUsadas.length)} recolhivel={compacto} aberta={verEtiquetas} onAlternar={() => setVerEtiquetas((v) => !v)}>
          <View style={styles.chips}>
            {etiquetasUsadas.map((u) => {
              const ativa = etiquetaEscolhida === u.etiqueta;
              return (
                <Pressable key={u.etiqueta} style={[styles.chip, ativa && styles.chipAtivo]} onPress={() => setEtiquetaEscolhida(ativa ? null : u.etiqueta)}>
                  <Text style={[styles.chipTexto, ativa && styles.chipTextoAtivo]}>{`${u.etiqueta} (${u.total})`}</Text>
                </Pressable>
              );
            })}
          </View>
          {etiquetaEscolhida && (
            dasEtiquetas == null ? (
              <ActivityIndicator />
            ) : dasEtiquetas.length === 0 ? (
              <Text style={styles.vazio}>Nenhuma nota com esta etiqueta.</Text>
            ) : (
              dasEtiquetas.map((c) => <ComprovanteLinha key={c.id} comprovante={c} aoMudar={recarregar} />)
            )
          )}
        </SecaoRecolhivel>
      )}

      <SecaoRecolhivel
        titulo={comQuantidade('Arquivados', arquivados?.length)}
        aberta={verArquivados}
        onAlternar={() => setVerArquivados((v) => !v)}
      >
        {arquivados == null ? (
          <ActivityIndicator />
        ) : arquivados.length === 0 ? (
          <Text style={styles.vazio}>Nenhum comprovante arquivado.</Text>
        ) : (
          arquivados.map((c) => <ComprovanteLinha key={c.id} comprovante={c} arquivado aoMudar={recarregar} />)
        )}
      </SecaoRecolhivel>

      {casaId != null && (compacto ? (
        <SecaoRecolhivel titulo="Exportar para o contador" aberta={verExportar} onAlternar={() => setVerExportar((v) => !v)}>
          <ExportarComprovantes casaId={casaId} semTitulo />
        </SecaoRecolhivel>
      ) : (
        <ExportarComprovantes casaId={casaId} />
      ))}

      {/* Na tela Mais há um item só, Comprovantes; os seus, de todas as casas, ficam aqui */}
      <Pressable onPress={() => router.push('/(app)/mais/comprovantes/meus' as Href)} accessibilityRole="link" style={styles.meus}>
        <Text style={styles.link}>Meus comprovantes</Text>
        <Text style={styles.meusDica}>Tudo o que você enviou, de todas as casas, para ver ou baixar</Text>
      </Pressable>

      {casaId != null && (
        <EscolherDespesaSheet visivel={ligando != null} casaId={casaId} onEscolher={ligar} onFechar={() => setLigando(null)} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:      { padding: 24, gap: 14 },
  centro:         { flex: 1, alignItems: 'center', justifyContent: 'center' },
  intro:          { fontSize: 14, color: cores.textoMedio },
  titulo:         { fontSize: 14, fontWeight: '600', color: cores.textoMedio, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 8 },
  vazio:          { fontSize: 14, color: cores.textoSuave },
  bloco:          { gap: 14 },
  recebido:       { borderWidth: 1, borderColor: cores.primaria, borderRadius: raio.md, padding: 14, gap: 8 },
  botaoRecebido:  { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 12, alignItems: 'center' },
  botaoRecebidoTexto: { color: cores.textoInverso, fontWeight: '600' },
  link:           { color: cores.primaria, fontWeight: '600', textAlign: 'center' },
  meus:           { gap: 2, marginTop: 8, paddingVertical: 8 },
  meusDica:       { fontSize: 12, color: cores.textoSuave, textAlign: 'center' },
  ligado:         { gap: 4 },
  agora:          { color: cores.primaria },
  legenda:        { fontSize: 13, fontWeight: '600', color: cores.textoMedio },
  chips:          { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip:           { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 14 },
  chipAtivo:      { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  chipTexto:      { fontSize: 14, color: cores.textoMedio },
  chipTextoAtivo: { color: cores.primaria, fontWeight: '600' },
});
