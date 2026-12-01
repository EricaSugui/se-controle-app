import { useCallback, useState } from 'react';
import { escolherArquivo, reduzirFoto } from '@/src/components/ui/escolherArquivo';
import { enviarComprovante } from '@/src/services/api/comprovantes';
import { notificar } from '@/src/utils/confirmar';
import { lerQrDaImagem } from '@/src/utils/lerQrDaImagem';
import { lerQrDaNfce } from '@/src/utils/nfce';
import { ACEITAR_COMPROVANTE, base64DoDataUrl, bytesDoBase64, tamanhoCabe, textoAvisos } from '@/src/utils/comprovantes';
import type { ComprovanteEnviado } from '@/src/types';

/**
 * Escolher (ou fotografar) e enviar um comprovante. Foto grande é reduzida no
 * navegador antes de ir. Arquivo repetido na casa avisa, mas é guardado.
 * `anexar` precisa ser chamado direto do toque (o navegador só abre o
 * seletor de arquivos a partir de um gesto da pessoa).
 */
export function useEnvioComprovante(casaId: number | null, compraId: number | null, aoEnviar: (r: ComprovanteEnviado) => void) {
  const [enviando, setEnviando] = useState(false);

  const anexar = useCallback(
    async (capturar: boolean) => {
      if (casaId == null) return;
      try {
        const escolhido = await escolherArquivo(ACEITAR_COMPROVANTE, { capturar });
        if (!escolhido) return;
        setEnviando(true);
        // QR da NFC-e: lido na foto original (a reduzida pode borrar o código), no aparelho
        const nfce = escolhido.dataUrl.startsWith('data:image/') ? lerQrDaNfce((await lerQrDaImagem(escolhido.dataUrl)) ?? '') : null;
        const arquivo = await reduzirFoto(escolhido);
        const base64 = base64DoDataUrl(arquivo.dataUrl);
        if (!tamanhoCabe(bytesDoBase64(base64))) {
          notificar('Arquivo grande demais', 'O comprovante passa de 10 MB. Envie uma foto menor ou um PDF mais leve.');
          return;
        }
        const resposta = await enviarComprovante({
          casa_id: casaId,
          compra_id: compraId,
          nome_arquivo: arquivo.nome,
          conteudo_base64: base64,
          ...(nfce ? { chave_acesso: nfce.chave, ...(nfce.url ? { url_consulta: nfce.url } : {}) } : {}),
        });
        const aviso = textoAvisos(resposta.avisos);
        if (aviso) notificar('Atenção', aviso);
        aoEnviar(resposta);
      } catch (e: unknown) {
        notificar('Erro', (e as Error).message);
      } finally {
        setEnviando(false);
      }
    },
    [casaId, compraId, aoEnviar]
  );

  return { enviando, anexar };
}
