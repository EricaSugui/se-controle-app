import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { lerQrNoAparelho } from '@/modules/leitor-qr';
import { escalaDaFoto } from '@/src/utils/reducaoFoto';
import { ehFotoInteira, emPontos, girada, type Recorte } from '@/src/utils/recorte';

// Foto no app Android, antes do envio: procura o QR na foto original e reduz
// como na web (escalaDaFoto, JPEG a 85%). Regravar também descarta os
// metadados da foto (local, aparelho). Os temporários são apagados na hora.

const QUALIDADE = 0.85;

export type FotoPreparada = { dataUrl: string; tamanho: number; qr: string | null };

function apagar(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // já removido: nada a fazer
  }
}

/** Largura e altura da foto já na orientação em que ela é vista. */
export async function medirNoAparelho(uri: string) {
  const imagem = await ImageManipulator.manipulate(uri).renderAsync();
  return { largura: imagem.width, altura: imagem.height };
}

export async function prepararFotoNoAparelho(uri: string, recorte: Recorte, procurarQr: boolean): Promise<FotoPreparada> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();

  const inicio = Date.now();
  // o QR é procurado na foto original (vale mesmo que o recorte o deixe de fora), por um leitor nativo; falha na leitura não impede o envio
  const qr = !procurarQr ? null : await lerQrNoAparelho(uri).catch((erro) => {
    if (process.env.EXPO_PUBLIC_APP_ENV === 'desenvolvimento') console.log(`leitor de QR falhou: ${erro}`);
    return null;
  });
  const leitura = Date.now() - inicio;

  const contexto = ImageManipulator.manipulate(original);
  if (recorte.giro) contexto.rotate(recorte.giro);
  const vista = girada(original.width, original.height, recorte.giro);
  const parte = emPontos(recorte, vista.largura, vista.altura);
  if (!ehFotoInteira(recorte)) contexto.crop({ originX: parte.x, originY: parte.y, width: parte.largura, height: parte.altura });
  const escala = escalaDaFoto(parte.largura, parte.altura);
  if (escala < 1) contexto.resize({ width: Math.round(parte.largura * escala) });
  const imagem = await contexto.renderAsync();
  const reduzida = await imagem.saveAsync({ format: SaveFormat.JPEG, compress: QUALIDADE, base64: true });
  // só no DEV: tempos, para medir no aparelho (sem o conteúdo do QR)
  if (process.env.EXPO_PUBLIC_APP_ENV === 'desenvolvimento') {
    console.log(`foto ${original.width}x${original.height} -> ${imagem.width}x${imagem.height}: QR ${!procurarQr ? 'não procurado' : qr ? 'lido' : 'não achado'} em ${leitura} ms; total ${Date.now() - inicio} ms`);
  }

  apagar(reduzida.uri);
  const base64 = reduzida.base64!;
  return { dataUrl: `data:image/jpeg;base64,${base64}`, tamanho: Math.floor((base64.length * 3) / 4), qr };
}
