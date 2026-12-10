// Aviso de versão nova do app Android: compara o versionCode instalado com o
// publicado no Firebase Remote Config. Com `versao_codigo_minima`, a versão
// abaixo dela não abre (plano: se-controle-workspace, docs/planos/versao-minima.md).

export type VersaoPublicada = { versao: string; versao_codigo: number; url: string; versao_codigo_minima?: number };

/** Parâmetro do Remote Config com um JSON: {"versao","versao_codigo","url"} e, opcional, "versao_codigo_minima". */
export const PARAMETRO_VERSAO = 'android_versao_publicada';

/** Lê o valor do parâmetro; vazio, incompleto ou sem https: sem aviso. */
export function lerVersaoDoParametro(texto: string): VersaoPublicada | null {
  try {
    const v = JSON.parse(texto) as Partial<Record<keyof VersaoPublicada, unknown>>;
    const { versao, versao_codigo, url, versao_codigo_minima: minima } = v ?? {};
    if (typeof versao !== 'string' || !versao.trim()) return null;
    if (typeof versao_codigo !== 'number' || !Number.isInteger(versao_codigo) || versao_codigo <= 0) return null;
    if (typeof url !== 'string' || !url.startsWith('https://')) return null;
    // mínima inválida ou acima da publicada (ninguém conseguiria cumprir): ignorada
    const minimaValida = typeof minima === 'number' && Number.isInteger(minima) && minima > 0 && minima <= versao_codigo;
    return { versao: versao.trim(), versao_codigo, url, ...(minimaValida ? { versao_codigo_minima: minima } : {}) };
  } catch {
    return null;
  }
}

export function temVersaoNova(instalada: number | null | undefined, publicada: VersaoPublicada | null | undefined): boolean {
  if (!instalada || !publicada) return false;
  return publicada.versao_codigo > instalada;
}

/** A versão instalada está abaixo da mínima: o app não abre até atualizar. Sem dado, abre. */
export function atualizacaoObrigatoria(instalada: number | null | undefined, publicada: VersaoPublicada | null | undefined): boolean {
  if (!instalada || !publicada?.versao_codigo_minima) return false;
  return instalada < publicada.versao_codigo_minima;
}
