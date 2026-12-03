// Aviso de versão nova do app Android: compara o versionCode instalado com o
// publicado (GET /app/android).

export type VersaoPublicada = { versao: string; versao_codigo: number; url: string };

export function temVersaoNova(instalada: number | null | undefined, publicada: VersaoPublicada | null | undefined): boolean {
  if (!instalada || !publicada) return false;
  return publicada.versao_codigo > instalada;
}
