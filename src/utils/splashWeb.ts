// Splash da web. O HTML publicado já traz um bloco por cima de tudo (`#splash-web`, em app/+html.tsx) com o logo
// sobre o creme da splash da APK: aparece assim que o HTML chega, antes do JavaScript, e cobre o carregamento do
// código e a entrada (sessão e onboarding). Sai quando o app fica pronto, no mesmo ponto em que a APK esconde a
// splash nativa (app/_layout.tsx), mas nunca antes de um tempo mínimo contado desde a abertura da página: com o
// carregamento rápido ela ainda aparece como splash, e com o lento sai na hora, sem somar espera.

/** Tempo mínimo da splash na tela, contado desde a abertura da página. */
export const SPLASH_MINIMO_MS = 2000;

/** Duração do esmaecer na saída; igual à transição do CSS em app/+html.tsx. */
export const SPLASH_ESMAECER_MS = 300;

/** Quanto falta para a splash poder sair: o que resta do mínimo, ou zero se o app demorou mais que ele. */
export function esperaDaSplash(desdeAAberturaMs: number, minimoMs = SPLASH_MINIMO_MS): number {
  return Math.max(0, Math.round(minimoMs - desdeAAberturaMs));
}

/** Esconde a splash da web (esmaece e remove). Fora da web, ou sem o bloco, não faz nada. Pode ser chamada mais de uma vez. */
export function esconderSplashWeb(): void {
  if (typeof document === 'undefined') return;
  const splash = document.getElementById('splash-web');
  if (!splash || splash.dataset.saindo) return;
  splash.dataset.saindo = '1';
  // performance.now() conta desde o início da navegação, antes até do HTML chegar
  setTimeout(() => {
    splash.classList.add('saindo');
    setTimeout(() => splash.remove(), SPLASH_ESMAECER_MS + 50);
  }, esperaDaSplash(performance.now()));
}
