import { formatDate } from './formatters';

// O que a despesa oferece no lugar do Editar, na lista, no quadro do celular e
// na página de leitura. Plano: docs/planos/detalhe-da-despesa.md (seção 2).
// Despesa que já entrou num acerto não se edita: à vista, corrige o valor
// (cancela e lança outra, e o próximo acerto ajusta); parcelada, só excluindo.

export type DespesaParaAcao = {
  podeEditar: boolean;
  emAcerto: boolean;
  totalParcelas: number;
  moedaOriginal: string | null;
  ehEstorno: boolean;
  canceladas: number;
};

export type AcaoDeEdicao =
  | { tipo: 'editar' }
  | { tipo: 'corrigir' }
  | { tipo: 'nenhuma'; motivo: string };

export const MOTIVO_SEM_PERMISSAO = 'Só quem lançou ou quem administra a casa altera esta despesa.';
const MOTIVO_ACERTADA = 'Já entrou num acerto. Para mudar, exclua e lance de novo.';

export function acaoDeEdicao(d: DespesaParaAcao): AcaoDeEdicao {
  if (!d.podeEditar) return { tipo: 'nenhuma', motivo: MOTIVO_SEM_PERMISSAO };
  if (!d.emAcerto) return { tipo: 'editar' };
  if (d.ehEstorno) return { tipo: 'nenhuma', motivo: 'Este estorno já entrou num acerto. Para mudar, exclua e registre de novo.' };
  // as mesmas condições que o back exige para substituir
  if (d.totalParcelas === 1 && !d.moedaOriginal && d.canceladas === 0) return { tipo: 'corrigir' };
  return { tipo: 'nenhuma', motivo: MOTIVO_ACERTADA };
}

export type DespesaParaExcluir = {
  descricao: string | null;
  emAcerto: boolean;
  acertoEm: string | null;
  grupoPartes: number;
};

/** Texto da confirmação de exclusão: a despesa acertada não some, vira cancelada. */
export function mensagemDeExclusao(d: DespesaParaExcluir): string {
  const nome = d.descricao ? ` (${d.descricao})` : '';
  const partes = d.grupoPartes >= 2;
  const pergunta = partes
    ? `Esta compra foi paga por ${d.grupoPartes} meios${nome}. Deseja excluir as ${d.grupoPartes} partes?`
    : `Deseja excluir esta despesa${nome}?`;
  if (!d.emAcerto) return `${pergunta} Todas as parcelas serão removidas.`;
  const quando = d.acertoEm ? ` de ${formatDate(d.acertoEm.slice(0, 10))}` : '';
  return `${pergunta} Ela já entrou no acerto${quando}: não some, fica cancelada, e o próximo acerto ajusta a diferença entre as pessoas.`;
}
