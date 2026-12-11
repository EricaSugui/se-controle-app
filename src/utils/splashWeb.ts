// Splash da web. O HTML publicado já traz um bloco por cima de tudo (`#splash-web`, em app/+html.tsx) com o logo
// sobre o creme da splash da APK: aparece assim que o HTML chega, antes do JavaScript, e cobre o carregamento do
// código e a entrada (sessão e onboarding). Sai quando o app fica pronto, no mesmo ponto em que a APK esconde a
// splash nativa (app/_layout.tsx), mas nunca antes de um tempo mínimo na tela: com o carregamento rápido ela ainda
// aparece como splash, e com o lento sai na hora, sem somar espera.
//
// O mínimo conta de quando a splash foi desenhada (o HTML grava `data-visivel-desde` no primeiro quadro), e não do
// início da navegação: a espera pelo HTML e a página anterior que o navegador segura ao recarregar não comem o
// mínimo (no computador, a splash parecia mais curta que no iPhone).

/** Tempo mínimo da splash na tela, contado de quando ela foi desenhada. */
export const SPLASH_MINIMO_MS = 2000;

/** Duração do esmaecer na saída; igual à transição do CSS em app/+html.tsx. */
export const SPLASH_ESMAECER_MS = 300;

/** Quanto falta para a splash poder sair: o que resta do mínimo, ou zero se ela já ficou mais que ele na tela. */
export function esperaDaSplash(naTelaMs: number, minimoMs = SPLASH_MINIMO_MS): number {
  return Math.max(0, Math.round(minimoMs - naTelaMs));
}

/** Esconde a splash da web (esmaece e remove). Fora da web, ou sem o bloco, não faz nada. Pode ser chamada mais de uma vez. */
export function esconderSplashWeb(): void {
  if (typeof document === 'undefined') return;
  const splash = document.getElementById('splash-web');
  if (!splash || splash.dataset.saindo) return;
  splash.dataset.saindo = '1';

  const sair = (desde: number) =>
    setTimeout(() => {
      splash.classList.add('saindo');
      setTimeout(() => splash.remove(), SPLASH_ESMAECER_MS + 50);
    }, esperaDaSplash(performance.now() - desde));

  const desde = Number(splash.dataset.visivelDesde);
  // sem a marca, a splash ainda não foi desenhada (por exemplo, aba aberta em segundo plano): conta do próximo quadro
  if (desde > 0) sair(desde);
  else requestAnimationFrame(() => sair(performance.now()));
}
