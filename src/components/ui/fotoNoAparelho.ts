import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { lerQrNoAparelho } from '@/modules/leitor-qr';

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

  const inicio = Date.now();
  // o QR é procurado na foto original, por um leitor nativo; falha na leitura não impede o envio
  const qr = await lerQrNoAparelho(uri).catch((erro) => {
    if (process.env.EXPO_PUBLIC_APP_ENV === 'desenvolvimento') console.log(`leitor de QR falhou: ${erro}`);
    return null;
  });
  const leitura = Date.now() - inicio;

  const contexto = ImageManipulator.manipulate(original);
  if (maior > LADO_MAXIMO) contexto.resize(original.width >= original.height ? { width: LADO_MAXIMO } : { height: LADO_MAXIMO });
  const imagem = await contexto.renderAsync();
  const reduzida = await imagem.saveAsync({ format: SaveFormat.JPEG, compress: QUALIDADE, base64: true });
  // só no DEV: tempos, para medir no aparelho (sem o conteúdo do QR)
  if (process.env.EXPO_PUBLIC_APP_ENV === 'desenvolvimento') {
    console.log(`foto ${original.width}x${original.height}: QR ${qr ? 'lido' : 'não achado'} em ${leitura} ms; total ${Date.now() - inicio} ms`);
  }

  apagar(reduzida.uri);
  const base64 = reduzida.base64!;
  return { dataUrl: `data:image/jpeg;base64,${base64}`, tamanho: Math.floor((base64.length * 3) / 4), qr };
}
