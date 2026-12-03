import { useCallback, useState } from 'react';
import type { PerguntaDeEnvio } from '@/src/components/domain/ComprovanteRepetidoSheet';
import { escolherArquivo, reduzirFoto } from '@/src/components/ui/escolherArquivo';
import type { ErroApi } from '@/src/services/api/client';
import { enviarComprovante } from '@/src/services/api/comprovantes';
import { notificar } from '@/src/utils/confirmar';
import { lerQrDaImagem } from '@/src/utils/lerQrDaImagem';
import { lerQrDaNfce } from '@/src/utils/nfce';
import { ACEITAR_COMPROVANTE, base64DoDataUrl, bytesDoBase64, tamanhoCabe, textoAvisos } from '@/src/utils/comprovantes';
import type { ComprovanteEnviado } from '@/src/types';

/**
 * Escolher (ou fotografar) e enviar um comprovante. Foto grande é reduzida no
 * aparelho antes de ir. Se parecer repetido (ou já apagado), nada é guardado
 * até a pessoa responder `pergunta` (mostrar com ComprovanteRepetidoSheet).
 * `anexar` precisa ser chamado direto do toque (o navegador só abre o
 * seletor de arquivos a partir de um gesto da pessoa).
 */
export function useEnvioComprovante(casaId: number | null, compraId: number | null, aoEnviar: (r: ComprovanteEnviado) => void) {
  const [enviando, setEnviando] = useState(false);
  const [pergunta, setPergunta] = useState<PerguntaDeEnvio | null>(null);

  const anexar = useCallback(
    async (capturar: boolean) => {
      if (casaId == null) return;
      try {
        const escolhido = await escolherArquivo(ACEITAR_COMPROVANTE, { capturar, prepararFoto: true, aoEscolher: () => setEnviando(true) });
        if (!escolhido) return;
        setEnviando(true);
        // QR da NFC-e: lido na foto original (a reduzida pode borrar o código), no aparelho
        // (no app, a escolha já devolve o QR achado na foto original)
        const textoQr = escolhido.qr !== undefined ? escolhido.qr : await lerQrDaImagem(escolhido.dataUrl);
        const nfce = textoQr ? lerQrDaNfce(textoQr) : null;
        const arquivo = await reduzirFoto(escolhido);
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
    [casaId, compraId, aoEnviar]
  );

  return { enviando, anexar, pergunta };
}
