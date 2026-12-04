// Regras do seletor de arquivos do aparelho (app Android). No navegador quem
// cuida disso é o próprio <input type="file">.

const POR_EXTENSAO: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
};

const GENERICO = 'application/octet-stream';

/** Do `accept` da web ficam só os tipos MIME; sem nenhum, qualquer arquivo. */
export function tiposDoSeletor(aceitar: string): string[] {
  const tipos = aceitar.split(',').map((t) => t.trim()).filter((t) => t.includes('/'));
  return tipos.length > 0 ? tipos : ['*/*'];
}

/** Tipo MIME do arquivo; quando o aparelho não informa, vem da extensão. */
export function tipoDoArquivo(nome: string, informado: string | null | undefined): string {
  if (informado && informado !== GENERICO) return informado;
  const extensao = nome.slice(nome.lastIndexOf('.') + 1).toLowerCase();
  return POR_EXTENSAO[extensao] ?? GENERICO;
}
