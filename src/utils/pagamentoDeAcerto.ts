import type { CasaParaAcerto, MovimentoRevisao } from '../types';

/** Com uma casa só não há o que escolher. */
export const casaInicial = (casas: CasaParaAcerto[]) => (casas.length === 1 ? casas[0].casa_id : null);

export const textoDiasDeDiferenca = (dias: number) =>
  dias > 0 ? ` (${dias} ${dias === 1 ? 'dia' : 'dias'} de diferença)` : '';

/** A opção só aparece quando há o que ligar ou onde registrar (nunca em fatura). */
export const cabePagamentoDeAcerto = (
  m: Pick<MovimentoRevisao, 'pagamentos_de_acerto'>,
  casas: CasaParaAcerto[],
  contaTipo: string | null
) => contaTipo !== 'credito' && (casas.length > 0 || (m.pagamentos_de_acerto?.length ?? 0) > 0);
