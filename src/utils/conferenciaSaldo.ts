// Textos da conferência com o saldo do banco. A conta é feita no backend.

import { formatCurrency, formatDate } from './formatters';
import type { ConferenciaSaldo, ItemConferencia } from '../types';

export type GrupoDaTela = {
  chave: string;
  titulo: string;
  explicacao: string;
  total: number;
  /** Cada bloco é uma lista, com um subtítulo quando há mais de uma. */
  blocos: { titulo?: string; itens: ItemConferencia[] }[];
};

export const confere = (c: ConferenciaSaldo) => c.situacao === 'ok' && c.diferenca === 0;

export function comSinal(valor: number): string {
  return `${valor > 0 ? '+ ' : valor < 0 ? '− ' : ''}${formatCurrency(Math.abs(valor))}`;
}

const SITUACOES: Record<string, string> = {
  pendente: 'para revisar',
  transferencia: 'marcada como transferência',
  estorno: 'marcada como estorno, sem compra',
  outro: 'resolvida sem lançamento',
};

export const textoSituacao = (s: string | undefined) => (s ? SITUACOES[s] ?? s : null);

/** Só os grupos que têm algo a mostrar. */
export function gruposDaConferencia(c: ConferenciaSaldo): GrupoDaTela[] {
  const grupos: GrupoDaTela[] = [
    {
      chave: 'sem_efeito',
      titulo: 'Linhas do extrato sem efeito no Tenência',
      explicacao: 'O banco movimentou, e nada foi lançado. Revise as pendentes; transferências ainda não mudam o saldo.',
      total: c.linhas_sem_efeito.total,
      blocos: [{ itens: c.linhas_sem_efeito.itens }],
    },
    {
      chave: 'faturas',
      titulo: 'Faturas de cartão',
      explicacao: 'O Tenência desconta a fatura no vencimento, pela soma das compras. O extrato mostra o que foi pago.',
      total: c.faturas.total,
      blocos: [
        { titulo: 'Pago no extrato', itens: c.faturas.pagas },
        { titulo: 'Contado no Tenência', itens: c.faturas.contadas },
      ],
    },
    {
      chave: 'sem_linha',
      titulo: 'Lançamentos sem linha no extrato',
      explicacao: 'Lançados no Tenência nesta conta, sem movimento do banco ligado. Podem estar na conta errada, repetidos ou só sem vínculo.',
      total: c.lancamentos_sem_linha.total,
      blocos: [{ itens: c.lancamentos_sem_linha.itens }],
    },
    {
      chave: 'desencontros',
      titulo: 'Datas ou valores diferentes',
      explicacao: 'A linha e o lançamento estão ligados, mas o valor ou o lado do saldo-base não bate.',
      total: c.datas_ou_valores.total,
      blocos: [{ itens: c.datas_ou_valores.itens }],
    },
  ];
  return grupos
    .map((g) => ({ ...g, blocos: g.blocos.filter((b) => b.itens.length > 0) }))
    .filter((g) => g.blocos.length > 0);
}

export function quantidadeDoGrupo(g: GrupoDaTela): number {
  return g.blocos.reduce((n, b) => n + b.itens.length, 0);
}

export function avisosDaConferencia(c: ConferenciaSaldo): string[] {
  const avisos: string[] = [];
  if (c.dia_em_aberto) avisos.push('O dia conferido ainda não acabou: o saldo pode mudar.');
  if (c.sem_extrato.length > 0) {
    const trechos = c.sem_extrato.slice(0, 3).map((t) => (t.de === t.ate ? formatDate(t.de) : `${formatDate(t.de)} a ${formatDate(t.ate)}`));
    avisos.push(`Sem extrato importado em: ${trechos.join(', ')}${c.sem_extrato.length > 3 ? ' e outros trechos' : ''}.`);
  }
  if (!confere(c) && c.primeiro_dia_diferente) {
    avisos.push(
      `Primeiro dia com diferença: ${formatDate(c.primeiro_dia_diferente)}.${c.dias_sao_pista ? ' No Itaú use só como pista: o saldo de alguns dias não fecha com os próprios movimentos do banco.' : ''}`
    );
  }
  return avisos;
}

/** Quando não há comparação, o porquê. */
export function motivoSemComparacao(c: ConferenciaSaldo): string | null {
  if (c.situacao === 'sem_saldo_base') {
    return 'Esta conta ainda não tem saldo de partida. Informe o saldo e a data em Cartões e contas, em Editar.';
  }
  if (c.situacao === 'antes_do_saldo_base') {
    return `O saldo de partida desta conta é de ${formatDate(c.conta.saldo_base_data ?? '')}. Só dá para conferir dessa data em diante.`;
  }
  return null;
}
