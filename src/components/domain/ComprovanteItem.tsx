import { useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { definirVisibilidadeDoComprovante, desarquivarComprovante, descartarComprovante, excluirComprovante, getLinkDoComprovante, lerNotaDoComprovante } from '@/src/services/api/comprovantes';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { useLeituraDisponivel } from '@/src/hooks/useLeituraDisponivel';
import { EtiquetasDoComprovante } from '@/src/components/domain/EtiquetasDoComprovante';
import { EditarDadosDaNotaSheet } from '@/src/components/domain/EditarDadosDaNotaSheet';
import { SugestoesDoComprovanteSheet } from '@/src/components/domain/SugestoesDoComprovanteSheet';
import { detalheDoComprovante, ehPdf, linhasDaSugestao, tituloDoComprovante } from '@/src/utils/comprovantes';
import { cores, raio } from '@/src/theme/tokens';
import type { Comprovante } from '@/src/types';

type Props = {
  comprovante: Comprovante;
  /** Texto e ação de ligar/desligar; some se não vier. */
  acaoDeLigacao?: { texto: string; aoPressionar: () => void };
  /** Ligado a uma despesa por "Achar despesa" (existente ou nova). Sem isto, vale aoMudar. */
  aoLigar?: (id: number) => void;
  /** Depois de editar os dados da nota ou arquivar: recarregar a lista. */
  aoMudar: () => void;
  /** Na seção Arquivados: só ver, desarquivar e apagar para sempre. */
  arquivado?: boolean;
};

/**
 * Uma linha de comprovante: o que a nota diz, "Ver" (link temporário do
 * arquivo original) e "Excluir" (desativa; o arquivo original fica guardado).
 */
export function ComprovanteItem({ comprovante: c, acaoDeLigacao, aoMudar, aoLigar, arquivado = false }: Props) {
  const [abrindo, setAbrindo] = useState(false);
  const [editando, setEditando] = useState(false);
  const [lendo, setLendo] = useState(false);
  const [lidaAgora, setLidaAgora] = useState<Comprovante | null>(null);
  const [leituraIndisponivel, setLeituraIndisponivel] = useState(false);
  const temLeitura = useLeituraDisponivel();
  const [sugerindo, setSugerindo] = useState(false);
  // privado de outra pessoa: só mostra que existe
  if (c.privado_de_outro) {
    return (
      <View style={styles.item}>
        <Text style={styles.titulo}>🔒 Comprovante privado</Text>
        <Text style={styles.detalhe}>Outro membro da casa guardou um comprovante desta despesa e não o compartilhou.</Text>
      </View>
    );
  }
  // casa de onde a pessoa saiu: o comprovante é dela, a casa e a despesa não
  const fora = c.sou_membro === false;
  const podeApagar = c.pode_apagar ?? c.pode_editar;
  const mudaVisibilidade = c.sou_dono && (fora ? c.visibilidade === 'casa' : !arquivado);
  // sem despesa ainda: é a hora de achar a que combina (ou criar uma)
  const semDespesa = c.compra_id == null && !arquivado && !fora;
  const linhas = linhasDaSugestao(c);

  async function ver() {
    // No navegador, a janela abre já no toque (senão o bloqueador de pop-up
    // barra a abertura depois da espera pelo link)
    const janela = Platform.OS === 'web' ? (globalThis as any).window?.open('', '_blank') : null;
    setAbrindo(true);
    try {
      const { url } = await getLinkDoComprovante(c.id);
      if (janela) janela.location.href = url;
      else await Linking.openURL(url);
    } catch (e: unknown) {
      janela?.close();
      notificar('Erro', (e as Error).message);
    } finally {
      setAbrindo(false);
    }
  }

  function lerANota() {
    confirmar(
      {
        titulo: 'Ler a nota?',
        mensagem:
          'A imagem é enviada à Microsoft (Azure) para ser lida. O que for lido (estabelecimento, data, valor e moeda) é salvo nos dados da nota, ' +
          'e você pode corrigir ou descartar. Cada nota é lida uma vez só.',
        textoConfirmar: 'Ler a nota',
        destrutivo: false,
      },
      async () => {
        setLendo(true);
        try {
          const lida = await lerNotaDoComprovante(c.id);
          if (!lida.leitura_a_conferir) {
            notificar('Leitura da nota', 'A leitura não achou nada novo para preencher. Complete os dados à mão, se quiser.');
            aoMudar();
            return;
          }
          // a lista só é recarregada quando a janela fecha, para ela não sumir no meio
          setLidaAgora(lida);
          setEditando(true);
        } catch (e: unknown) {
          if ((e as { codigo?: string }).codigo === 'leitura_indisponivel') setLeituraIndisponivel(true);
          notificar('Leitura da nota', (e as Error).message);
        } finally {
          setLendo(false);
        }
      }
    );
  }

  function fecharDados() {
    setEditando(false);
    if (lidaAgora) {
      setLidaAgora(null);
      aoMudar();
    }
  }

  function conferirNoPortal() {
    if (!c.url_consulta) return;
    if (Platform.OS === 'web') (globalThis as any).window?.open(c.url_consulta, '_blank', 'noopener,noreferrer');
    else Linking.openURL(c.url_consulta).catch(() => notificar('Erro', 'Não foi possível abrir o portal.'));
  }

  async function mudarVisibilidade() {
    try {
      await definirVisibilidadeDoComprovante(c.id, c.visibilidade === 'casa' ? 'privado' : 'casa');
      aoMudar();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    }
  }

  function apagarParaSempre() {
    confirmar(
      {
        titulo: 'Apagar para sempre?',
        mensagem:
          'O arquivo e os dados lidos da nota serão apagados e não dá para recuperar. A despesa continua. ' +
          'Se precisar do arquivo, baixe antes (em Mais > Meus comprovantes).',
        textoConfirmar: 'Apagar para sempre',
      },
      async () => {
        try {
          await descartarComprovante(c.id);
          aoMudar();
        } catch (e: unknown) {
          notificar('Erro', (e as Error).message);
        }
      }
    );
  }

  async function desarquivar() {
    try {
      await desarquivarComprovante(c.id);
      aoMudar();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    }
  }

  function arquivar() {
    confirmar(
      {
        titulo: 'Arquivar comprovante?',
        mensagem: 'Ele sai da lista e fica em Arquivados, com o arquivo guardado. Dá para desarquivar quando quiser.',
        textoConfirmar: 'Arquivar',
      },
      async () => {
        try {
          await excluirComprovante(c.id);
          aoMudar();
        } catch (e: unknown) {
          notificar('Erro', (e as Error).message);
        }
      }
    );
  }

  return (
    <View style={styles.item}>
      <View style={styles.linhaTopo}>
        <Text style={styles.icone}>{ehPdf(c) ? '📄' : '🖼️'}</Text>
        <View style={styles.textos}>
          <Text style={styles.titulo} numberOfLines={1}>{tituloDoComprovante(c)}</Text>
          <Text style={styles.detalhe}>{detalheDoComprovante(c)}</Text>
          <Text style={styles.detalhe}>{c.visibilidade === 'casa' ? '👥 Compartilhado com a casa' : '🔒 Só quem enviou vê'}</Text>
          {c.leitura_a_conferir && <Text style={styles.selo}>Leitura a conferir</Text>}
        </View>
      </View>

      {linhas.map((l) => (
        <Text key={l.rotulo} style={styles.sugestao}>
          <Text style={styles.sugestaoRotulo}>{l.rotulo}: </Text>
          {l.valor}
        </Text>
      ))}

      <EtiquetasDoComprovante comprovante={fora ? { ...c, sou_dono: false } : c} aoMudar={aoMudar} />

      <View style={styles.acoes}>
        <Pressable onPress={ver} disabled={abrindo} accessibilityRole="link">
          {abrindo ? <ActivityIndicator size="small" /> : <Text style={styles.link}>Ver</Text>}
        </Pressable>
        {c.url_consulta && (
          <Pressable onPress={conferirNoPortal} accessibilityRole="link">
            <Text style={styles.link}>Conferir no portal</Text>
          </Pressable>
        )}
        {arquivado && c.pode_editar && (
          <Pressable onPress={desarquivar} accessibilityRole="link">
            <Text style={styles.link}>Desarquivar</Text>
          </Pressable>
        )}
        {!arquivado && acaoDeLigacao && (
          <Pressable onPress={acaoDeLigacao.aoPressionar} accessibilityRole="link">
            <Text style={styles.link}>{acaoDeLigacao.texto}</Text>
          </Pressable>
        )}
        {!arquivado && semDespesa && (
          <Pressable onPress={() => setSugerindo(true)} accessibilityRole="link">
            <Text style={styles.link}>Achar despesa</Text>
          </Pressable>
        )}
        {mudaVisibilidade && (
          <Pressable onPress={mudarVisibilidade} accessibilityRole="link">
            <Text style={styles.link}>{c.visibilidade === 'casa' ? 'Deixar privado' : 'Compartilhar com a casa'}</Text>
          </Pressable>
        )}
        {!arquivado && !fora && c.sou_dono && !c.lido_em && !lidaAgora && temLeitura && !leituraIndisponivel && (
          <Pressable onPress={lerANota} disabled={lendo} accessibilityRole="link">
            {lendo ? <ActivityIndicator size="small" /> : <Text style={styles.link}>Ler a nota</Text>}
          </Pressable>
        )}
        {!arquivado && c.pode_editar && (
          <Pressable onPress={() => setEditando(true)} accessibilityRole="link">
            <Text style={styles.link}>Dados da nota</Text>
          </Pressable>
        )}
        {!arquivado && c.pode_editar && (
          <Pressable onPress={arquivar} accessibilityRole="link">
            <Text style={styles.linkPerigo}>Arquivar</Text>
          </Pressable>
        )}
        {podeApagar && (
          <Pressable onPress={apagarParaSempre} accessibilityRole="link">
            <Text style={styles.linkPerigo}>Apagar para sempre</Text>
          </Pressable>
        )}
      </View>

      <EditarDadosDaNotaSheet
        visivel={editando}
        comprovante={lidaAgora ?? c}
        onSalvo={(atualizado) => {
          setEditando(false);
          setLidaAgora(null);
          aoMudar();
          // acabou de dizer quanto foi: já mostra a despesa que combina
          if (semDespesa && atualizado.valor != null) setSugerindo(true);
        }}
        onDescartado={() => {
          setEditando(false);
          setLidaAgora(null);
          aoMudar();
        }}
        onFechar={fecharDados}
      />

      {semDespesa && (
        <SugestoesDoComprovanteSheet
          visivel={sugerindo}
          comprovante={c}
          onLigado={() => {
            setSugerindo(false);
            if (aoLigar) aoLigar(c.id);
            else aoMudar();
          }}
          onFechar={() => setSugerindo(false)}
          onPreencherDados={() => {
            setSugerindo(false);
            setEditando(true);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  item:           { backgroundColor: cores.fundoSuave, borderRadius: raio.md, padding: 12, gap: 6 },
  linhaTopo:      { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icone:          { fontSize: 22 },
  textos:         { flex: 1 },
  titulo:         { fontSize: 15, fontWeight: '600', color: cores.textoForte },
  detalhe:        { fontSize: 12, color: cores.textoSuave, marginTop: 2 },
  selo:           { alignSelf: 'flex-start', marginTop: 4, fontSize: 12, fontWeight: '600', color: cores.alerta, backgroundColor: cores.alertaSuave, borderRadius: raio.md, paddingVertical: 2, paddingHorizontal: 8 },
  sugestao:       { fontSize: 12, color: cores.textoMedio },
  sugestaoRotulo: { fontWeight: '600' },
  acoes:          { flexDirection: 'row', gap: 18, marginTop: 4, alignItems: 'center', flexWrap: 'wrap' },
  link:           { fontSize: 14, color: cores.primaria, fontWeight: '600' },
  linkPerigo:     { fontSize: 14, color: cores.negativo, fontWeight: '600' },
});
