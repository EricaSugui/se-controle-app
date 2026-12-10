import { useCallback, useState } from 'react';
import type { PerguntaDeEnvio } from '@/src/components/domain/ComprovanteRepetidoSheet';
import type { PedidoDeRecorte } from '@/src/components/domain/RecorteDaFoto';
import { escolherArquivo, recortarNoNavegador, reduzirFoto, type PedirRecorte } from '@/src/components/ui/escolherArquivo';
import type { ErroApi } from '@/src/services/api/client';
import { enviarComprovante } from '@/src/services/api/comprovantes';
import { notificar } from '@/src/utils/confirmar';
import { lerQrDaImagem } from '@/src/utils/lerQrDaImagem';
import { lerQrDaNfce } from '@/src/utils/nfce';
import { FOTO_INTEIRA } from '@/src/utils/recorte';
import { procurarQrNaNota } from '@/src/utils/qrDaNota';
import { useMoedas } from '@/src/context/MoedasContext';
import { Platform } from 'react-native';
import { ACEITAR_COMPROVANTE, base64DoDataUrl, bytesDoBase64, tamanhoCabe, textoAvisos } from '@/src/utils/comprovantes';
import type { ComprovanteEnviado } from '@/src/types';
import type { ArquivoRecebido } from '@/src/utils/arquivoRecebido';

/**
 * Escolher (ou fotografar) e enviar um comprovante. Imagem passa antes por
 * `recorte` (mostrar com RecorteDaFoto) e foto grande é reduzida no aparelho. Se parecer repetido (ou já apagado), nada é guardado
 * até a pessoa responder `pergunta` (mostrar com ComprovanteRepetidoSheet).
 * `anexar` precisa ser chamado direto do toque (o navegador só abre o
 * seletor de arquivos a partir de um gesto da pessoa).
 */
export function useEnvioComprovante(casaId: number | null, compraId: number | null, aoEnviar: (r: ComprovanteEnviado) => void) {
  const [enviando, setEnviando] = useState(false);
  const [pergunta, setPergunta] = useState<PerguntaDeEnvio | null>(null);

  const [recorte, setRecorte] = useState<PedidoDeRecorte | null>(null);
  // o QR fiscal que o app entende é o brasileiro
  const procurarQr = procurarQrNaNota(useMoedas().paisDaCasa(casaId));

  const anexar = useCallback(
    async (capturar: boolean, recebido: ArquivoRecebido | null = null) => {
      if (casaId == null) return;
      try {
        const pedirRecorte: PedirRecorte = (foto) =>
          new Promise((resolve) =>
            setRecorte({
              ...foto,
              responder: (escolha) => {
                setRecorte(null);
                resolve(escolha);
              },
            })
          );
        const escolhido = await escolherArquivo(ACEITAR_COMPROVANTE, { capturar, prepararFoto: true, procurarQr, pedirRecorte, recebido, aoEscolher: () => setEnviando(true) });
        if (!escolhido) return;
        // na web o recorte é perguntado aqui; no app a escolha já vem recortada
        const parte = Platform.OS === 'web' ? await recortarNoNavegador(escolhido, pedirRecorte) : FOTO_INTEIRA;
        if (!parte) return;
        setEnviando(true);
        // QR da NFC-e: lido na foto original (a reduzida pode borrar o código), no aparelho
        // (no app, a escolha já devolve o QR achado na foto original)
        const textoQr = escolhido.qr !== undefined ? escolhido.qr : procurarQr ? await lerQrDaImagem(escolhido.dataUrl) : null;
        const nfce = textoQr ? lerQrDaNfce(textoQr) : null;
        const arquivo = await reduzirFoto(escolhido, parte);
        const base64 = base64DoDataUrl(arquivo.dataUrl);
        if (!tamanhoCabe(bytesDoBase64(base64))) {
          notificar('Arquivo grande demais', 'O comprovante passa de 10 MB. Envie uma foto menor ou um PDF mais leve.');
          return;
        }
        const entrada = {
          casa_id: casaId,
          compra_id: compraId,
          nome_arquivo: arquivo.nome,
          conteudo_base64: base64,
          ...(nfce ? { chave_acesso: nfce.chave, ...(nfce.url ? { url_consulta: nfce.url } : {}) } : {}),
        };
        try {
          const resposta = await enviarComprovante({ ...entrada, perguntar_repetido: true });
          const aviso = textoAvisos(resposta.avisos);
          if (aviso) notificar('Atenção', aviso);
          aoEnviar(resposta);
        } catch (e: unknown) {
          const erro = e as ErroApi;
          if (erro.codigo !== 'comprovante_repetido' && erro.codigo !== 'comprovante_apagado') throw e;
          setPergunta({
            titulo: erro.titulo ?? 'Parece repetido',
            mensagem: erro.message,
            desistir: () => setPergunta(null),
            enviarMesmoAssim: async () => {
              setPergunta(null);
              setEnviando(true);
              try {
                // a pessoa já viu a pergunta: o aviso da resposta não precisa ser repetido
                aoEnviar(await enviarComprovante(entrada));
              } catch (falha: unknown) {
                notificar('Erro', (falha as Error).message);
              } finally {
                setEnviando(false);
              }
            },
          });
        }
      } catch (e: unknown) {
        notificar('Erro', (e as Error).message);
      } finally {
        setEnviando(false);
      }
    },
    [casaId, compraId, aoEnviar, procurarQr]
  );

  return { enviando, anexar, pergunta, recorte };
}
