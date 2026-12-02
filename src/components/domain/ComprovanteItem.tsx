import { useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { definirVisibilidadeDoComprovante, desarquivarComprovante, descartarComprovante, excluirComprovante, getLinkDoComprovante, lerNotaDoComprovante } from '@/src/services/api/comprovantes';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { EtiquetasDoComprovante } from '@/src/components/domain/EtiquetasDoComprovante';
import { EditarDadosDaNotaSheet } from '@/src/components/domain/EditarDadosDaNotaSheet';
import { SugestoesDoComprovanteSheet } from '@/src/components/domain/SugestoesDoComprovanteSheet';
import { detalheDoComprovante, ehPdf, linhasDaSugestao, temDadosDaNota, tituloDoComprovante } from '@/src/utils/comprovantes';
import { cores, raio } from '@/src/theme/tokens';
import { quantosCandidatos } from '@/src/utils/comprovantes';
import type { CandidatosDaNota, Comprovante } from '@/src/types';

type Props = {
  comprovante: Comprovante;
  /** Texto e ação de ligar/desligar; some se não vier. */
  acaoDeLigacao?: { texto: string; aoPressionar: () => void };
  /** Depois de editar os dados da nota ou arquivar: recarregar a lista. */
  aoMudar: () => void;
  /** Na seção Arquivados: só ver, desarquivar e apagar para sempre. */
  arquivado?: boolean;
};

/**
 * Uma linha de comprovante: o que a nota diz, "Ver" (link temporário do
 * arquivo original) e "Excluir" (desativa; o arquivo original fica guardado).
 */
export function ComprovanteItem({ comprovante: c, acaoDeLigacao, aoMudar, arquivado = false }: Props) {
  const [abrindo, setAbrindo] = useState(false);
  const [editando, setEditando] = useState(false);
  const [lendo, setLendo] = useState(false);
  const [candidatos, setCandidatos] = useState<CandidatosDaNota | null>(null);
  const [leituraIndisponivel, setLeituraIndisponivel] = useState(false);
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
  // sem despesa ainda: é a hora de achar a que combina (ou criar uma)
  const semDespesa = c.compra_id == null && !arquivado;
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
          'Para ler a nota, a imagem é enviada à Microsoft (Azure, nos EUA). Ela devolve só o total, a data, o estabelecimento e a moeda, ' +
          'e nada é guardado até você conferir e salvar. Quer ler agora?',
        textoConfirmar: 'Ler a nota',
        destrutivo: false,
      },
      async () => {
        setLendo(true);
        try {
          const { candidatos: lidos } = await lerNotaDoComprovante(c.id);
          if (quantosCandidatos(lidos) === 0) {
            notificar('Não consegui ler', 'A leitura não achou o total, a data nem o estabelecimento. Preencha os dados à mão.');
            return;
          }
          setCandidatos(lidos);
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
          'Se precisar do arquivo, exporte os comprovantes antes (em Mais > Comprovantes).',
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
        </View>
      </View>

      {linhas.map((l) => (
        <Text key={l.rotulo} style={styles.sugestao}>
          <Text style={styles.sugestaoRotulo}>{l.rotulo}: </Text>
          {l.valor}
        </Text>
      ))}

      <EtiquetasDoComprovante comprovante={c} aoMudar={aoMudar} />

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
        {!arquivado && c.sou_dono && (
          <Pressable onPress={mudarVisibilidade} accessibilityRole="link">
            <Text style={styles.link}>{c.visibilidade === 'casa' ? 'Deixar privado' : 'Compartilhar com a casa'}</Text>
          </Pressable>
        )}
        {!arquivado && c.sou_dono && !leituraIndisponivel && (
          <Pressable onPress={lerANota} disabled={lendo} accessibilityRole="link">
            {lendo ? <ActivityIndicator size="small" /> : <Text style={styles.link}>Ler a nota</Text>}
          </Pressable>
        )}
        {!arquivado && c.pode_editar && (
          <Pressable onPress={() => { setCandidatos(null); setEditando(true); }} accessibilityRole="link">
            <Text style={styles.link}>{temDadosDaNota(c) ? 'Editar dados' : 'Preencher dados da nota'}</Text>
          </Pressable>
        )}
        {!arquivado && c.pode_editar && (
          <Pressable onPress={arquivar} accessibilityRole="link">
            <Text style={styles.linkPerigo}>Arquivar</Text>
          </Pressable>
        )}
        {c.pode_editar && (
          <Pressable onPress={apagarParaSempre} accessibilityRole="link">
            <Text style={styles.linkPerigo}>Apagar para sempre</Text>
          </Pressable>
        )}
      </View>

      <EditarDadosDaNotaSheet
        visivel={editando}
        comprovante={c}
        candidatos={candidatos}
        onSalvo={(atualizado) => {
          setEditando(false);
          setCandidatos(null);
          aoMudar();
          // acabou de dizer quanto foi: já mostra a despesa que combina
          if (semDespesa && atualizado.valor != null) setSugerindo(true);
        }}
        onFechar={() => { setEditando(false); setCandidatos(null); }}
      />

      {semDespesa && (
        <SugestoesDoComprovanteSheet
          visivel={sugerindo}
          comprovante={c}
          onLigado={() => {
            setSugerindo(false);
            aoMudar();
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
  sugestao:       { fontSize: 12, color: cores.textoMedio },
  sugestaoRotulo: { fontWeight: '600' },
  acoes:          { flexDirection: 'row', gap: 18, marginTop: 4, alignItems: 'center', flexWrap: 'wrap' },
  link:           { fontSize: 14, color: cores.primaria, fontWeight: '600' },
  linkPerigo:     { fontSize: 14, color: cores.negativo, fontWeight: '600' },
});
