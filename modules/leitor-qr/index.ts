import { requireOptionalNativeModule } from 'expo';

type LeitorQr = { lerDaImagem(uri: string): Promise<string | null> };

// só existe no app Android; na web o QR é lido no navegador (lerQrDaImagem)
const nativo = requireOptionalNativeModule<LeitorQr>('LeitorQr');

/** Texto do QR achado na foto, ou null. */
export async function lerQrNoAparelho(uri: string): Promise<string | null> {
  return (await nativo?.lerDaImagem(uri)) ?? null;
}
