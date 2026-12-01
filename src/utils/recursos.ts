// Recursos ligados ou desligados no build, por variável EXPO_PUBLIC_*.
// O Expo só troca o valor quando a variável é lida com o nome literal
// (process.env.EXPO_PUBLIC_X), por isso cada recurso lê a sua aqui.

export function recursoLigado(valor: string | undefined): boolean {
  return valor === 'true';
}

/**
 * Jornada fiscal (marcar despesa como dedutível, beneficiário, revisão do ano,
 * pacote fiscal e país da casa). Escondida por padrão desde 01/12/2026: é
 * interpretação fiscal sobre dado sensível. Decisão final depois da conversa
 * com o advogado e dos testes de janeiro. A API e as tabelas não mudam.
 * Ligar com EXPO_PUBLIC_JORNADA_FISCAL=true.
 */
export const jornadaFiscalAtiva = recursoLigado(process.env.EXPO_PUBLIC_JORNADA_FISCAL);
