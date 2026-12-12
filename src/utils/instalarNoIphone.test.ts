import { describe, expect, it } from '@jest/globals';
import { aparelhoApple, diasEntre, mostrarCartaoDeInstalar, somarDias } from './instalarNoIphone';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0 Mobile/15E148 Safari/604.1';
const IPAD_ANTIGO = 'Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-G960U) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

describe('tipo de aparelho Apple', () => {
  it('reconhece o iPhone, no Safari e no Chrome', () => {
    expect(aparelhoApple(IPHONE, 5)).toBe('iphone');
    expect(aparelhoApple(IPHONE_CHROME, 5)).toBe('iphone');
  });

  it('reconhece o iPad, inclusive o que se apresenta como Mac (pela tela de toque)', () => {
    expect(aparelhoApple(IPAD_ANTIGO, 5)).toBe('ipad');
    expect(aparelhoApple(MAC, 5)).toBe('ipad');
  });

  it('Mac de verdade, Android e computador não são aparelho Apple de toque', () => {
    expect(aparelhoApple(MAC, 0)).toBeNull();
    expect(aparelhoApple(ANDROID, 5)).toBeNull();
    expect(aparelhoApple(WINDOWS, 0)).toBeNull();
  });
});

describe('datas', () => {
  it('conta e soma dias, atravessando o mês', () => {
    expect(diasEntre('2026-12-11', '2027-01-10')).toBe(30);
    expect(somarDias('2026-12-11', 30)).toBe('2027-01-10');
  });
});

describe('cartão de instalar', () => {
  const base = { aparelho: 'iphone' as const, instalado: false, appInstalado: { iphone: null, ipad: null }, escolha: {}, hoje: '2026-12-11' };

  it('aparece no iPhone pelo navegador, sem escolha nem app instalado', () => {
    expect(mostrarCartaoDeInstalar(base)).toBe(true);
  });

  it('não aparece fora do iPhone e do iPad, nem no app instalado', () => {
    expect(mostrarCartaoDeInstalar({ ...base, aparelho: null })).toBe(false);
    expect(mostrarCartaoDeInstalar({ ...base, instalado: true })).toBe(false);
  });

  it('respeita "Não mostrar mais" e "já instalei"', () => {
    expect(mostrarCartaoDeInstalar({ ...base, escolha: { naoMostrar: true } })).toBe(false);
    expect(mostrarCartaoDeInstalar({ ...base, escolha: { jaInstalei: true } })).toBe(false);
  });

  it('"Agora não" esconde até o dia marcado', () => {
    expect(mostrarCartaoDeInstalar({ ...base, escolha: { agoraNaoAte: '2027-01-10' } })).toBe(false);
    expect(mostrarCartaoDeInstalar({ ...base, escolha: { agoraNaoAte: '2027-01-10' }, hoje: '2027-01-10' })).toBe(true);
  });

  it('com o app aberto há até 60 dias naquele tipo de aparelho, não aparece; depois, volta', () => {
    expect(mostrarCartaoDeInstalar({ ...base, appInstalado: { iphone: '2026-12-01' } })).toBe(false);
    expect(mostrarCartaoDeInstalar({ ...base, appInstalado: { iphone: '2026-10-12' } })).toBe(false);
    expect(mostrarCartaoDeInstalar({ ...base, appInstalado: { iphone: '2026-10-11' } })).toBe(true);
  });

  it('o app instalado no iPhone não esconde o cartão no iPad', () => {
    expect(mostrarCartaoDeInstalar({ ...base, aparelho: 'ipad', appInstalado: { iphone: '2026-12-10', ipad: null } })).toBe(true);
  });

  it('back antigo, sem a informação, não esconde o cartão', () => {
    expect(mostrarCartaoDeInstalar({ ...base, appInstalado: undefined })).toBe(true);
  });
});
