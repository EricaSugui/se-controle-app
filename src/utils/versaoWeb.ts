// Aviso de versão nova na web. A web não guarda cópia própria, mas uma aba aberta desde antes da release segue com o
// código que carregou. O build publica o código num arquivo com hash no nome (`/_expo/static/js/web/entry-<hash>.js`):
// se o `index.html` publicado agora aponta para outro arquivo que o da aba, há versão nova. Em desenvolvimento
// (sem hash) nada casa e não há aviso. Docs: docs/produto/backlog.md (workspace), "Aviso de versão nova na web".

/**
 * Geração do código da web. Some 1 **só** numa release que quebra a aba antiga (por exemplo, quando o back deixa de
 * aceitar o que ela manda): a aba com número menor para de funcionar até recarregar. No resto das releases, não
 * mexer; a faixa "Há uma versão nova" continua como convite.
 */
export const GERACAO_WEB = 1;

const ENTRADA = /\/_expo\/static\/js\/web\/entry-[A-Za-z0-9]+\.js/;

/** O arquivo de entrada citado no HTML, ou null (desenvolvimento, página de erro, outro formato). */
export function entradaDoHtml(html: string): string | null {
  return html.match(ENTRADA)?.[0] ?? null;
}

/** O arquivo de entrada que esta aba carregou, a partir dos endereços dos scripts da página. */
export function entradaCarregada(scripts: string[]): string | null {
  for (const src of scripts) {
    const achou = src.match(ENTRADA)?.[0];
    if (achou) return achou;
  }
  return null;
}

/** Há versão nova quando as duas pontas são conhecidas e diferentes. Na dúvida, não avisa. */
export function webTemVersaoNova(carregada: string | null, publicada: string | null): boolean {
  return carregada !== null && publicada !== null && carregada !== publicada;
}

// Versão mínima na web (docs/planos/versao-minima.md, no workspace): o build publica a sua geração numa <meta> do
// index.html. A aba com geração menor que a publicada não serve mais e precisa recarregar.
const META_GERACAO = /<meta[^>]*name="tenencia-geracao"[^>]*content="(\d+)"/;

/** A geração publicada no HTML, ou null (HTML de antes da mínima, página de erro, outro formato). */
export function geracaoDoHtml(html: string): number | null {
  const achou = html.match(META_GERACAO)?.[1];
  return achou ? Number(achou) : null;
}

/** A aba precisa recarregar quando a geração publicada é maior que a dela. Na dúvida, não trava. */
export function webPrecisaRecarregar(daAba: number, publicada: number | null): boolean {
  return publicada !== null && publicada > daAba;
}
