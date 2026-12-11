// Manutenção parcial: o back recusa as gravações (503, codigo "manutencao") e a
// leitura continua. Este estado é de todo o app: a faixa o mostra, e o cliente da API
// o liga quando uma gravação é recusada. Plano: se-controle-workspace,
// docs/planos/manutencao-parcial.md.

export type EstadoManutencao = { ativa: boolean; mensagem: string | null };

export const TEXTO_PADRAO = 'O Tenência está em manutenção: dá para consultar, mas não para lançar ou alterar agora.';

let estado: EstadoManutencao = { ativa: false, mensagem: null };
const ouvintes = new Set<() => void>();

export function lerManutencao(): EstadoManutencao {
  return estado;
}

export function definirManutencao(novo: EstadoManutencao) {
  if (novo.ativa === estado.ativa && novo.mensagem === estado.mensagem) return;
  estado = novo;
  ouvintes.forEach((ouvir) => ouvir());
}

export function ouvirManutencao(ouvir: () => void): () => void {
  ouvintes.add(ouvir);
  return () => ouvintes.delete(ouvir);
}

/** Uma resposta de erro da API é a da manutenção? */
export const ehErroDeManutencao = (status: number, codigo: string | undefined) => status === 503 && codigo === 'manutencao';
