import { describe, expect, it } from '@jest/globals';
import { entradaCarregada, entradaDoHtml, webTemVersaoNova } from './versaoWeb';

const html = (hash: string) => `<html><body><script src="/_expo/static/js/web/entry-${hash}.js" defer></script></body></html>`;

describe('aviso de versão nova na web', () => {
  it('lê o arquivo de entrada do HTML publicado', () => {
    expect(entradaDoHtml(html('a1b2c3'))).toBe('/_expo/static/js/web/entry-a1b2c3.js');
    expect(entradaDoHtml('<html>sem script</html>')).toBeNull();
    // desenvolvimento: sem hash no nome
    expect(entradaDoHtml('<script src="/node_modules/expo-router/entry.bundle?platform=web"></script>')).toBeNull();
  });

  it('acha o arquivo que a aba carregou, entre os scripts da página', () => {
    expect(entradaCarregada(['https://x.test/outro.js', 'https://x.test/_expo/static/js/web/entry-a1b2c3.js'])).toBe('/_expo/static/js/web/entry-a1b2c3.js');
    expect(entradaCarregada(['/a.js'])).toBeNull();
  });

  it('avisa só quando as duas pontas são conhecidas e diferentes', () => {
    expect(webTemVersaoNova('/e-1.js', '/e-2.js')).toBe(true);
    expect(webTemVersaoNova('/e-1.js', '/e-1.js')).toBe(false);
    expect(webTemVersaoNova(null, '/e-2.js')).toBe(false);
    expect(webTemVersaoNova('/e-1.js', null)).toBe(false);
  });
});
