// Aviso de versão nova do app Android: compara o versionCode instalado com o
// publicado no Firebase Remote Config.

export type VersaoPublicada = { versao: string; versao_codigo: number; url: string };

/** Parâmetro do Remote Config com um JSON: {"versao","versao_codigo","url"}. */
export const PARAMETRO_VERSAO = 'android_versao_publicada';

/** Lê o valor do parâmetro; vazio, incompleto ou sem https: sem aviso. */
export function lerVersaoDoParametro(texto: string): VersaoPublicada | null {
  try {
    const v = JSON.parse(texto) as Partial<Record<keyof VersaoPublicada, unknown>>;
    const { versao, versao_codigo, url } = v ?? {};
    if (typeof versao !== 'string' || !versao.trim()) return null;
    if (typeof versao_codigo !== 'number' || !Number.isInteger(versao_codigo) || versao_codigo <= 0) return null;
    if (typeof url !== 'string' || !url.startsWith('https://')) return null;
    return { versao: versao.trim(), versao_codigo, url };
  } catch {
    return null;
  }
}

export function temVersaoNova(instalada: number | null | undefined, publicada: VersaoPublicada | null | undefined): boolean {
  if (!instalada || !publicada) return false;
  return publicada.versao_codigo > instalada;
}
