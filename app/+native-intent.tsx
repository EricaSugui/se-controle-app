// Endereços que o sistema abre no app. O "Compartilhar para o Tenência" chega
// como secontrolern://expo-sharing (expo-sharing): vai para a tela que recebe o arquivo.

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  if (/^([a-z][a-z0-9+.-]*:\/\/)?\/?expo-sharing\b/i.test(path)) return '/mais/receber-arquivo';
  return path;
}
