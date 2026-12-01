// Regras de tela das despesas dedutíveis (P3, C4). Plano: se-controle-workspace,
// docs/planos/comprovantes.md, seção 13. Agnóstico por país: nada aqui sabe de
// uma natureza em particular; elas vêm do catálogo da casa.

import type { ItemRevisaoFiscal, NaturezaFiscal, PaisFiscal, StatusFiscal } from '../types';

export const ROTULO_PAIS: Record<PaisFiscal, string> = { BR: 'Brasil', US: 'Estados Unidos', JP: 'Japão', ZZ: 'Várias / automático' };
export const PAISES_FISCAIS: PaisFiscal[] = ['BR', 'US', 'JP', 'ZZ'];

export function rotuloDoStatus(status: StatusFiscal | null | undefined): string {
  return status === 'dedutivel' ? 'Dedutível' : status === 'nao_dedutivel' ? 'Não dedutível' : 'Sem revisão';
}

/** A natureza que a categoria sugere, se for uma só; senão a pessoa escolhe. */
export function naturezaSugerida(naturezas: NaturezaFiscal[], categoriaId: number | null | undefined): NaturezaFiscal | null {
  if (categoriaId == null) return null;
  const sugeridas = naturezas.filter((n) => n.categoria_ids.includes(categoriaId));
  return sugeridas.length === 1 ? sugeridas[0] : null;
}

export const nomeDaNatureza = (naturezas: NaturezaFiscal[], id: number | null | undefined) =>
  naturezas.find((n) => n.id === id)?.nome ?? null;

/**
 * Anos para revisar, do mais provável ao menos. Na época de declarar (até
 * junho) o ano que interessa é o anterior; depois, o corrente.
 */
export function anosParaRevisao(hoje: string): { anos: number[]; padrao: number } {
  const [ano, mes] = hoje.split('-').map(Number);
  return { anos: [ano, ano - 1, ano - 2], padrao: mes <= 6 ? ano - 1 : ano };
}

/**
 * O que falta numa despesa dedutível para o pacote ficar completo: o
 * beneficiário, o comprovante e o CPF/CNPJ do prestador (que mora no
 * comprovante). Despesa sem decisão ou não dedutível não tem pendência.
 */
export function pendenciasDoItem(i: Pick<ItemRevisaoFiscal, 'fiscal_status' | 'beneficiario_id' | 'comprovantes' | 'comprovantes_com_emitente'>): string[] {
  if (i.fiscal_status !== 'dedutivel') return [];
  const faltas: string[] = [];
  if (i.beneficiario_id == null) faltas.push('sem beneficiário');
  if (i.comprovantes === 0) faltas.push('sem comprovante');
  else if (i.comprovantes_com_emitente === 0) faltas.push('sem CPF/CNPJ do prestador');
  return faltas;
}

/** O ano-calendário inteiro, como período do pacote (de 1º de janeiro a 31 de dezembro). */
export const periodoDoAno = (ano: number) => ({ de: `${ano}-01-01`, ate: `${ano}-12-31` });

/**
 * Aviso antes de baixar o pacote: o que ainda não foi decidido não entra, e o
 * que está dedutível pode ter pendências. null quando não há o que avisar.
 */
export function avisoDoPacote(resumo: { pendentes: number; dedutiveis: number }): string | null {
  if (resumo.dedutiveis === 0) return 'Ainda não há despesas marcadas como dedutíveis neste ano.';
  if (resumo.pendentes > 0) return `Ainda há ${resumo.pendentes} ${resumo.pendentes === 1 ? 'despesa' : 'despesas'} para revisar; ${resumo.pendentes === 1 ? 'ela não entra' : 'elas não entram'} no pacote.`;
  return null;
}
