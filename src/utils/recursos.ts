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

/**
 * Comprovantes (menu Mais). Escondido por padrão enquanto o armazenamento não
 * está ligado no ambiente (fase B): sem ele o back responde 503 e a tela só
 * diria "indisponível". Ligar com EXPO_PUBLIC_COMPROVANTES=true quando as
 * variáveis COMPROVANTES_S3_* estiverem no back.
 */
export const comprovantesAtivos = recursoLigado(process.env.EXPO_PUBLIC_COMPROVANTES);
