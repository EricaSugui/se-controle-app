const nomesSeguros = /^[a-zA-Z0-9._-]+$/;

export function nomeArquivoRelatorio(nome: string | null, extensao: string, padrao = 'relatorio-acerto'): string {
  if (nome && nomesSeguros.test(nome)) return nome;
  return `${padrao}.${extensao}`;
}
