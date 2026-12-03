import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { ladosParaProcurarQr, lerQrNoJpeg } from '@/src/utils/qrNoJpeg';

// Foto no app Android, antes do envio: procura o QR na foto original e reduz
// como na web (lado maior de 2000 px, JPEG a 85%). Regravar também descarta os
// metadados da foto (local, aparelho). Os temporários são apagados na hora.

const LADO_MAXIMO = 2000;
const QUALIDADE = 0.85;

export type FotoPreparada = { dataUrl: string; tamanho: number; qr: string | null };

function apagar(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // já removido: nada a fazer
  }
}

export async function prepararFotoNoAparelho(uri: string): Promise<FotoPreparada> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const maior = Math.max(original.width, original.height);

  async function gravar(lado: number, qualidade: number, base64: boolean) {
    const contexto = ImageManipulator.manipulate(original);
    if (lado < maior) contexto.resize(original.width >= original.height ? { width: lado } : { height: lado });
    const imagem = await contexto.renderAsync();
    return imagem.saveAsync({ format: SaveFormat.JPEG, compress: qualidade, base64 });
  }

  const inicio = Date.now();
  let qr: string | null = null;
  for (const lado of ladosParaProcurarQr(maior)) {
    const temporario = await gravar(lado, 0.92, false);
    try {
      qr = lerQrNoJpeg(await new File(temporario.uri).bytes());
    } finally {
      apagar(temporario.uri);
    }
    if (qr) break;
  }
  // só no DEV: tempo da busca do QR, para medir no aparelho (sem o conteúdo)
  if (process.env.EXPO_PUBLIC_APP_ENV === 'desenvolvimento') {
    console.log(`foto ${original.width}x${original.height}: QR ${qr ? 'lido' : 'não achado'} em ${Date.now() - inicio} ms`);
  }

  const reduzida = await gravar(Math.min(maior, LADO_MAXIMO), QUALIDADE, true);
  apagar(reduzida.uri);
  const base64 = reduzida.base64!;
  return { dataUrl: `data:image/jpeg;base64,${base64}`, tamanho: Math.floor((base64.length * 3) / 4), qr };
}
