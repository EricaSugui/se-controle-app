// Etiquetas do comprovante: palavras livres da pessoa para separar as notas
// (ex.: "Dedutível", "Médico"). O app não dá significado a elas. Plano:
// se-controle-workspace, docs/planos/etiquetas.md.

export const MAX_ETIQUETAS = 5;
export const MAX_TAMANHO_ETIQUETA = 30;

/** Para comparar: sem acento, sem maiúscula, sem espaço sobrando. */
export function chaveDaEtiqueta(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** null se pode usar; senão a mensagem. A mesma regra do servidor. */
export function erroDaEtiqueta(texto: string, atuais: string[]): string | null {
  const limpa = texto.replace(/\s+/g, ' ').trim();
  if (limpa === '') return 'Escreva a etiqueta.';
  if (limpa.length > MAX_TAMANHO_ETIQUETA) return `A etiqueta pode ter até ${MAX_TAMANHO_ETIQUETA} caracteres.`;
  if (/[,;|/\\]/.test(limpa)) return 'A etiqueta não pode ter vírgula, ponto e vírgula, barra ou |.';
  if (atuais.some((t) => chaveDaEtiqueta(t) === chaveDaEtiqueta(limpa))) return 'Esta etiqueta já está no comprovante.';
  if (atuais.length >= MAX_ETIQUETAS) return `No máximo ${MAX_ETIQUETAS} etiquetas por comprovante.`;
  return null;
}

/**
 * As etiquetas que a pessoa já usou e ainda não estão no comprovante, filtradas
 * pelo que ela está digitando (sem acento nem maiúscula).
 */
export function sugestoesDeEtiqueta(usadas: { etiqueta: string }[], atuais: string[], digitado: string): string[] {
  const jaTem = new Set(atuais.map(chaveDaEtiqueta));
  const busca = chaveDaEtiqueta(digitado);
  return usadas.map((u) => u.etiqueta).filter((t) => !jaTem.has(chaveDaEtiqueta(t)) && (busca === '' || chaveDaEtiqueta(t).includes(busca)));
}

/** "Esta nota irá para 2 pastas no pacote (Médico, Dedutível): o mesmo arquivo, copiado em cada uma." */
export function avisoDePastas(etiquetas: string[]): string | null {
  if (etiquetas.length < 2) return null;
  return `Esta nota irá para ${etiquetas.length} pastas no pacote (${etiquetas.join(', ')}): o mesmo arquivo, copiado em cada uma.`;
}

const CHAVE_AVISO = 'tenencia:aviso-etiquetas-visto';

/** O aviso com "tem certeza?" aparece só na primeira vez que a pessoa usa mais de uma etiqueta. */
export function jaViuOAvisoDeEtiquetas(): boolean {
  try {
    return (globalThis as { localStorage?: { getItem(k: string): string | null } }).localStorage?.getItem(CHAVE_AVISO) === '1';
  } catch {
    return false;
  }
}

export function marcarAvisoDeEtiquetasVisto(): void {
  try {
    (globalThis as { localStorage?: { setItem(k: string, v: string): void } }).localStorage?.setItem(CHAVE_AVISO, '1');
  } catch {
    // sem armazenamento local: o aviso aparece de novo, sem prejuízo
  }
}
