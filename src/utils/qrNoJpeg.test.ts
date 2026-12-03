import { describe, expect, it } from '@jest/globals';
import { encode } from 'jpeg-js';
import QRCode from 'qrcode';
import { ladosParaProcurarQr, lerQrNoJpeg } from './qrNoJpeg';

/** Foto sintética: fundo branco com o QR num canto, como numa nota. */
function foto(texto: string | null, largura = 900, altura = 1200): Uint8Array {
  const data = Buffer.alloc(largura * altura * 4, 255);
  if (texto) {
    const { modules } = QRCode.create(texto, { errorCorrectionLevel: 'M' });
    const ponto = 6;
    for (let l = 0; l < modules.size; l++) {
      for (let c = 0; c < modules.size; c++) {
        if (!modules.data[l * modules.size + c]) continue;
        for (let y = 0; y < ponto; y++) {
          for (let x = 0; x < ponto; x++) {
            const i = ((600 + l * ponto + y) * largura + 300 + c * ponto + x) * 4;
            data[i] = data[i + 1] = data[i + 2] = 0;
          }
        }
      }
    }
  }
  return new Uint8Array(encode({ data, width: largura, height: altura }, 85).data);
}

describe('lerQrNoJpeg', () => {
  it('lê o QR dentro de uma foto em JPEG', () => {
    const link = 'https://www.fazenda.sp.gov.br/consulta?p=123';
    expect(lerQrNoJpeg(foto(link))).toBe(link);
  });

  it('sem QR, ou bytes que não são JPEG, devolve null', () => {
    expect(lerQrNoJpeg(foto(null))).toBeNull();
    expect(lerQrNoJpeg(new Uint8Array([1, 2, 3]))).toBeNull();
  });
});

describe('ladosParaProcurarQr', () => {
  it('foto grande: vários tamanhos', () => {
    expect(ladosParaProcurarQr(4000)).toEqual([1600, 2400, 1000]);
  });

  it('nunca amplia e não repete tamanho', () => {
    expect(ladosParaProcurarQr(1200)).toEqual([1200, 1000]);
    expect(ladosParaProcurarQr(800)).toEqual([800]);
  });
});
