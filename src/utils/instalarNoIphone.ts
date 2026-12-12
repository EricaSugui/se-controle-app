// Instalar o Tenência na tela de início do iPhone ou iPad (docs/planos/instalar-no-iphone.md, no workspace).
// O iPhone não deixa o site oferecer um botão "Instalar": o app mostra o caminho (Compartilhar → "Adicionar à Tela
// de Início") num cartão no dashboard. Aqui ficam as regras, sem tela.

export type AparelhoApple = 'iphone' | 'ipad';

/** O que o back sabe: o último dia em que a pessoa abriu pelo app instalado, por tipo de aparelho. */
export type AppInstalado = Partial<Record<AparelhoApple, string | null>>;

/** O que a pessoa escolheu neste navegador. */
export type EscolhaDoCartao = {
  /** "Agora não": o cartão volta depois deste dia (AAAA-MM-DD). */
  agoraNaoAte?: string;
  /** "Não mostrar mais". */
  naoMostrar?: boolean;
  /** "Pronto, já instalei". */
  jaInstalei?: boolean;
};

/** "Agora não" esconde o cartão por este tanto. */
export const DIAS_AGORA_NAO = 30;
/** Sem abrir pelo app instalado há mais que isto, o ícone pode ter sido apagado: o cartão volta. */
export const DIAS_APP_INSTALADO_VALE = 60;

/**
 * O tipo de aparelho Apple pelo navegador. O iPad com iPadOS 13 ou mais novo se apresenta como Mac; o que o
 * diferencia é a tela de toque.
 */
export function aparelhoApple(userAgent: string, toquesMaximos: number): AparelhoApple | null {
  if (/iPhone|iPod/.test(userAgent)) return 'iphone';
  if (/iPad/.test(userAgent)) return 'ipad';
  if (/Macintosh/.test(userAgent) && toquesMaximos > 1) return 'ipad';
  return null;
}

/** Dias corridos de `de` até `ate` (datas AAAA-MM-DD). */
export function diasEntre(de: string, ate: string): number {
  return Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000);
}

/** Soma dias a uma data AAAA-MM-DD. */
export function somarDias(data: string, dias: number): string {
  return new Date(Date.parse(`${data}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
}

/** O cartão de instalar aparece? */
export function mostrarCartaoDeInstalar(p: {
  aparelho: AparelhoApple | null;
  /** aberto pelo app instalado (não pelo navegador) */
  instalado: boolean;
  appInstalado: AppInstalado | undefined;
  escolha: EscolhaDoCartao;
  hoje: string;
}): boolean {
  if (!p.aparelho || p.instalado) return false;
  if (p.escolha.naoMostrar || p.escolha.jaInstalei) return false;
  if (p.escolha.agoraNaoAte && p.hoje < p.escolha.agoraNaoAte) return false;
  const ultimo = p.appInstalado?.[p.aparelho];
  if (ultimo && diasEntre(ultimo, p.hoje) <= DIAS_APP_INSTALADO_VALE) return false;
  return true;
}

// --- No navegador ---

type NavegadorApple = { userAgent?: string; maxTouchPoints?: number; standalone?: boolean };

function navegador(): NavegadorApple | undefined {
  return (globalThis as { navigator?: NavegadorApple }).navigator;
}

/** O tipo de aparelho Apple deste navegador, ou null (computador, Android, app nativo). */
export function aparelhoDesteNavegador(): AparelhoApple | null {
  const n = navegador();
  return n?.userAgent ? aparelhoApple(n.userAgent, n.maxTouchPoints ?? 0) : null;
}

/** Aberto pelo app instalado na tela de início (e não pelo navegador). */
export function abertoPeloAppInstalado(): boolean {
  if (navegador()?.standalone === true) return true;
  const mm = (globalThis as { matchMedia?: (q: string) => { matches: boolean } }).matchMedia;
  return typeof mm === 'function' && mm('(display-mode: standalone)').matches;
}

/** O cabeçalho que o app instalado manda em /auth/me, para o back anotar o dia. */
export function cabecalhoDoAppInstalado(): Record<string, string> {
  const aparelho = aparelhoDesteNavegador();
  return aparelho && abertoPeloAppInstalado() ? { 'X-App-Instalado': aparelho } : {};
}

const CHAVE = 'tenencia:instalar-no-iphone';

type Armazenamento = { getItem(k: string): string | null; setItem(k: string, v: string): void };
function armazenamento(): Armazenamento | undefined {
  return (globalThis as { localStorage?: Armazenamento }).localStorage;
}

/** A escolha guardada neste navegador. */
export function lerEscolhaDoCartao(): EscolhaDoCartao {
  try {
    const texto = armazenamento()?.getItem(CHAVE);
    return texto ? (JSON.parse(texto) as EscolhaDoCartao) : {};
  } catch {
    return {};
  }
}

/** Guarda a escolha neste navegador (somada à que já havia). */
export function guardarEscolhaDoCartao(escolha: EscolhaDoCartao): void {
  try {
    armazenamento()?.setItem(CHAVE, JSON.stringify({ ...lerEscolhaDoCartao(), ...escolha }));
  } catch {
    // sem armazenamento local: o cartão volta na próxima abertura, sem prejuízo
  }
}
