// QR dentro de uma foto no app Android: o JPEG é decodificado em JavaScript
// (jpeg-js) e lido pelo mesmo leitor da web (jsQR). Nada sai do aparelho e
// não entra biblioteca de leitura de terceiros no app.

import { decode } from 'jpeg-js';
import jsQR from 'jsqr';

// o QR de uma nota inteira fotografada é pequeno, e cada escala acerta em casos diferentes
const LADOS = [1600, 2400, 1000];

/** Tamanhos (lado maior) em que vale procurar, sem ampliar a foto. */
export function ladosParaProcurarQr(ladoDaFoto: number): number[] {
  return [...new Set(LADOS.map((lado) => Math.min(lado, ladoDaFoto)))];
}

export function lerQrNoJpeg(bytes: Uint8Array): string | null {
  try {
    const imagem = decode(bytes, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 256 });
    const pixels = new Uint8ClampedArray(imagem.data.buffer, imagem.data.byteOffset, imagem.data.byteLength);
    return jsQR(pixels, imagem.width, imagem.height, { inversionAttempts: 'attemptBoth' })?.data || null;
  } catch {
    return null;
  }
}
