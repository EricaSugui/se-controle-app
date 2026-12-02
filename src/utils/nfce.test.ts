import { describe, expect, it } from '@jest/globals';
import { chaveDeAcessoValida, formatarChave, lerQrDaNfce, urlDeConsultaValida } from './nfce';

// 44 dígitos sintéticos com o dígito verificador certo (módulo 11)
function chaveSintetica(base43: string): string {
  let soma = 0;
  let peso = 2;
  for (let i = 42; i >= 0; i--) {
    soma += Number(base43[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  return base43 + String(resto < 2 ? 0 : 11 - resto);
}

const CHAVE = chaveSintetica('3526121234567800019065001000012345100012345');

describe('chaveDeAcessoValida', () => {
  it('confere o dígito verificador', () => {
    expect(chaveDeAcessoValida(CHAVE)).toBe(true);
    expect(chaveDeAcessoValida(CHAVE.slice(0, 43) + String((Number(CHAVE[43]) + 1) % 10))).toBe(false);
    expect(chaveDeAcessoValida(CHAVE.slice(0, 43))).toBe(false);
    expect(chaveDeAcessoValida('')).toBe(false);
  });
});

describe('urlDeConsultaValida', () => {
  it('só https de portal .gov.br', () => {
    expect(urlDeConsultaValida('https://www.nfce.fazenda.sp.gov.br/qrcode?p=1')).toBe(true);
    expect(urlDeConsultaValida('http://www.nfce.fazenda.sp.gov.br/qrcode?p=1')).toBe(false);
    expect(urlDeConsultaValida('https://gov.br.falso.com/x')).toBe(false);
    expect(urlDeConsultaValida('javascript:alert(1)')).toBe(false);
  });
});

describe('lerQrDaNfce', () => {
  it('QR online: link do portal com a chave e o hash', () => {
    const url = `https://www.nfce.fazenda.sp.gov.br/qrcode?p=${CHAVE}|2|1|1|ABCDEF0123`;
    expect(lerQrDaNfce(url)).toEqual({ chave: CHAVE, url });
  });

  it('formatos de outros estados: a chave pode vir em qualquer parte do texto', () => {
    expect(lerQrDaNfce(`https://nfce.sefaz.pe.gov.br/nfce-web/consultarNFCe?chNFe=${CHAVE}&nVersao=100`)?.chave).toBe(CHAVE);
    expect(lerQrDaNfce(`https%3A%2F%2Fwww.exemplo.gov.br%2Fqr%3Fp%3D${CHAVE}%7C2%7C1`)?.chave).toBe(CHAVE);
    expect(lerQrDaNfce(CHAVE)).toEqual({ chave: CHAVE, url: null }); // só a chave: sem link
  });

  it('o link só vale se for https de .gov.br; a chave continua valendo', () => {
    expect(lerQrDaNfce(`http://www.exemplo.gov.br/qr?p=${CHAVE}`)).toEqual({ chave: CHAVE, url: null });
    expect(lerQrDaNfce(`https://golpe.com/qr?p=${CHAVE}`)).toEqual({ chave: CHAVE, url: null });
  });

  it('não é NFC-e: QR de outra coisa, chave inválida ou número maior', () => {
    expect(lerQrDaNfce('https://exemplo.com/promocao')).toBeNull();
    expect(lerQrDaNfce(CHAVE.slice(0, 43) + String((Number(CHAVE[43]) + 1) % 10))).toBeNull();
    expect(lerQrDaNfce(CHAVE + '7')).toBeNull(); // 45 dígitos seguidos não são uma chave
    expect(lerQrDaNfce('')).toBeNull();
  });
});

describe('formatarChave', () => {
  it('agrupa de 4 em 4', () => {
    expect(formatarChave(CHAVE)).toBe(CHAVE.replace(/(\d{4})(?=\d)/g, '$1 '));
    expect(formatarChave(CHAVE).split(' ')).toHaveLength(11);
  });
});
