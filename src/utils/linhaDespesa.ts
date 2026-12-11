import type { Compra, EstadoConversao, ParcelaCaixa } from '@/src/types';
import { formatarEmMoeda } from './moeda';
import { acaoDeEdicao, type AcaoDeEdicao } from './acaoDaDespesa';

// Linha da lista de Despesas nos dois eixos:
// - competência: uma linha por COMPRA, com o valor total;
// - caixa: uma linha por PARCELA que sai do caixa no mês, com o valor da
//   parcela, mostrada pela data da compra (como a fatura do cartão).
// Tabela, cards e detalhes trabalham só com este formato.
export type LinhaDespesa = {
  id: number; // chave da linha: id da compra (competência) ou da parcela (caixa)
  compraId: number; // editar e excluir agem sobre a compra
  data: string; // data da compra
  descricao: string | null;
  categoria_nome: string | null;
  pessoa_nome: string | null;
  cartao_conta_nome: string | null;
  valor: number; // total da compra (competência) ou valor da parcela (caixa)
  valorParcela: number;
  totalParcelas: number;
  numeroParcela: number | null; // só no caixa
  dataCaixa: string | null; // só no caixa: quando o dinheiro sai
  competencia: string;
  despesa_fixa_id: number | null;
  competencia_referencia: string | null;
  pode_editar: boolean;
  casaId: number | null; // a moeda da linha é a da casa
  // P2b: compra em outra moeda; valor continua em reais
  moedaOriginal: string | null;
  valorOriginal: number | null;
  conversao: EstadoConversao | null;
  // estorno: a linha negativa tem a original; a original, o que já voltou (positivo)
  estornoDeId: number | null;
  aIdentificar: boolean;
  estornado: number;
  canceladas: number; // parcelas que a loja deixou de cobrar
  totalCompra: number; // valor da compra inteira, nos dois eixos
  // compra paga por mais de um meio: a marca "parte 1 de 2" só vale com 2 ou mais partes ativas
  grupoId: string | null;
  grupoPartes: number;
  grupoPosicao: number;
  // já entrou num acerto confirmado: troca o Editar e muda o aviso de exclusão
  emAcerto: boolean;
  acertoEm: string | null;
};

const acertoDe = (x: { em_acerto?: boolean; acerto_em?: string | null }) => ({
  emAcerto: x.em_acerto === true,
  acertoEm: x.acerto_em ?? null,
});

/** O que a linha oferece no lugar do Editar (regra em acaoDaDespesa). */
export function acaoDaLinha(l: LinhaDespesa): AcaoDeEdicao {
  return acaoDeEdicao({
    podeEditar: l.pode_editar,
    emAcerto: l.emAcerto,
    totalParcelas: l.totalParcelas,
    moedaOriginal: l.moedaOriginal,
    ehEstorno: l.estornoDeId != null || l.aIdentificar,
    canceladas: l.canceladas,
  });
}

const grupoDe = (x: Pick<Compra, 'grupo_id' | 'grupo_partes' | 'grupo_posicao'>) => ({
  grupoId: x.grupo_id ?? null,
  grupoPartes: Number(x.grupo_partes ?? 0),
  grupoPosicao: Number(x.grupo_posicao ?? 0),
});

/** "parte 1 de 2": só com duas ou mais partes ativas; sozinha, a despesa é comum. */
export function marcaDoGrupo(l: Pick<LinhaDespesa, 'grupoId' | 'grupoPartes' | 'grupoPosicao'>): string | undefined {
  return l.grupoId && l.grupoPartes >= 2 ? `parte ${l.grupoPosicao} de ${l.grupoPartes}` : undefined;
}

const estornoDe = (x: Pick<Compra, 'estorno_de_id' | 'estorno_a_identificar' | 'estornado' | 'parcelas_canceladas'>) => ({
  estornoDeId: x.estorno_de_id ?? null,
  aIdentificar: x.estorno_a_identificar === true,
  estornado: Number(x.estornado ?? 0),
  canceladas: Number(x.parcelas_canceladas ?? 0),
});

const moedaDe = (x: Pick<Compra, 'moeda_original' | 'valor_original' | 'conversao'>) => ({
  moedaOriginal: x.moeda_original ?? null,
  valorOriginal: x.valor_original != null ? Number(x.valor_original) : null,
  conversao: x.conversao ?? null,
});

export function deCompra(c: Compra): LinhaDespesa {
  return {
    id: c.id,
    compraId: c.id,
    data: c.data,
    descricao: c.descricao,
    categoria_nome: c.categoria_nome,
    pessoa_nome: c.pessoa_nome,
    cartao_conta_nome: c.cartao_conta_nome,
    valor: c.valor_total != null ? Number(c.valor_total) : c.valor_parcela * c.total_parcelas,
    valorParcela: c.valor_parcela,
    totalParcelas: c.total_parcelas,
    numeroParcela: null,
    dataCaixa: null,
    competencia: c.competencia,
    despesa_fixa_id: c.despesa_fixa_id ?? null,
    competencia_referencia: c.competencia_referencia ?? null,
    pode_editar: c.pode_editar,
    casaId: c.casa_id ?? null,
    ...moedaDe(c),
    ...estornoDe(c),
    totalCompra: c.valor_total != null ? Number(c.valor_total) : c.valor_parcela * c.total_parcelas,
    ...grupoDe(c),
    ...acertoDe(c),
  };
}

export function deParcela(p: ParcelaCaixa): LinhaDespesa {
  return {
    id: p.parcela_id,
    compraId: p.compra_id,
    data: p.data,
    descricao: p.descricao,
    categoria_nome: p.categoria_nome,
    pessoa_nome: p.pessoa_nome,
    cartao_conta_nome: p.cartao_conta_nome,
    valor: Number(p.valor),
    valorParcela: Number(p.valor),
    totalParcelas: p.total_parcelas,
    numeroParcela: p.numero_parcela,
    dataCaixa: p.data_caixa,
    competencia: p.competencia,
    despesa_fixa_id: p.despesa_fixa_id,
    competencia_referencia: p.competencia_referencia,
    pode_editar: p.pode_editar,
    casaId: p.casa_id ?? null,
    ...moedaDe(p),
    ...estornoDe(p),
    // as parcelas de uma compra têm o mesmo valor, salvo no conjunto (valor_total vem do back)
    totalCompra: p.valor_total != null ? Number(p.valor_total) : Number(p.valor) * p.total_parcelas,
    ...grupoDe(p),
    ...acertoDe(p),
  };
}

// Texto curto ao lado da linha: "2/3" no caixa, "3x" na competência; nada
// para compra à vista.
export function rotuloParcelas(l: LinhaDespesa): string | undefined {
  if (l.totalParcelas <= 1) return undefined;
  return l.numeroParcela != null ? `${l.numeroParcela}/${l.totalParcelas}` : `${l.totalParcelas}x`;
}

// "US$ 20,00 · estimado": o valor original ao lado do valor em reais, e se
// o valor em reais ainda é estimativa. undefined na moeda da casa.
export function rotuloMoeda(l: Pick<LinhaDespesa, 'moedaOriginal' | 'valorOriginal' | 'conversao'>): string | undefined {
  if (!l.moedaOriginal || l.valorOriginal == null) return undefined;
  const original = formatarEmMoeda(l.valorOriginal, l.moedaOriginal);
  return l.conversao === 'estimada' ? `${original} · estimado` : original;
}

/** rotuloMoeda direto de um registro da API (receita, P2b-2). */
export function rotuloMoedaDaApi(x: { moeda_original?: string | null; valor_original?: number | null; conversao?: EstadoConversao | null }): string | undefined {
  return rotuloMoeda({
    moedaOriginal: x.moeda_original ?? null,
    valorOriginal: x.valor_original != null ? Number(x.valor_original) : null,
    conversao: x.conversao ?? null,
  });
}
