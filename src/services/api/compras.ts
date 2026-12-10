import { api } from './client';
import type { Compra, CompraEmGrupo, PreviaDeJuntar, CompraEmGrupoInput, CompraInput, CompraParaEstorno, Parcela, ParcelaCaixa } from '../../types';

/** Registra o que voltou de uma despesa (valor positivo); nasce uma despesa negativa ligada a ela. */
export function registrarEstorno(
  compraId: number,
  input: { valor: number; data: string; cartao_conta_id?: number | null },
  chaveDeEnvio?: string
): Promise<Compra> {
  const caminho = `/compras/${compraId}/estornos`;
  if (chaveDeEnvio) return api.postWithHeaders<Compra>(caminho, input, { 'Idempotency-Key': chaveDeEnvio });
  return api.post<Compra>(caminho, input);
}

// Visão de caixa: parcelas que saem do caixa entre `de` e `ate` (AAAA-MM-DD).
/** A loja parou de cobrar da parcela `a_partir_de` em diante. */
export function cancelarParcelas(
  compraId: number,
  input: { a_partir_de: number; data: string }
): Promise<{ modo: 'removidas' | 'estorno'; quantidade: number; estorno_id: number | null }> {
  return api.post(`/compras/${compraId}/cancelar-parcelas`, input);
}

export function desfazerCancelamentoDeParcelas(compraId: number): Promise<void> {
  return api.delete<void>(`/compras/${compraId}/cancelar-parcelas`);
}

/** "De qual compra?" para um estorno que ficou a identificar. */
export function getComprasParaIdentificar(estornoId: number, busca = ''): Promise<CompraParaEstorno[]> {
  const query = busca.trim() ? `?busca=${encodeURIComponent(busca.trim())}` : '';
  return api.get<CompraParaEstorno[]>(`/compras/${estornoId}/compras-para-estorno${query}`);
}

export function identificarEstorno(estornoId: number, compraId: number): Promise<void> {
  return api.post<void>(`/compras/${estornoId}/identificar-estorno`, { estorno_de: compraId });
}

export function getComprasCaixa(de: string, ate: string): Promise<ParcelaCaixa[]> {
  return api.get<ParcelaCaixa[]>(`/compras/caixa?de=${de}&ate=${ate}`);
}

export function getCompras(competencia?: string, despesaFixaId?: number): Promise<Compra[]> {
  const params: string[] = [];
  if (competencia) params.push(`competencia=${competencia}`);
  if (despesaFixaId != null) params.push(`despesa_fixa_id=${despesaFixaId}`);
  const query = params.length > 0 ? `?${params.join('&')}` : '';
  return api.get<Compra[]>(`/compras${query}`);
}

export function getCompra(id: number): Promise<Compra> {
  return api.get<Compra>(`/compras/${id}`);
}

/** `chaveDeEnvio`: UUID do lançamento; o reenvio devolve o mesmo resultado, sem duplicar. */
export function createCompra(input: CompraInput, chaveDeEnvio?: string): Promise<Compra> {
  if (chaveDeEnvio) return api.postWithHeaders<Compra>('/compras', input, { 'Idempotency-Key': chaveDeEnvio });
  return api.post<Compra>('/compras', input);
}

export function updateCompra(id: number, input: CompraInput): Promise<Compra> {
  return api.put<Compra>(`/compras/${id}`, input);
}

export function deleteCompra(id: number): Promise<void> {
  return api.delete<void>(`/compras/${id}`);
}

export function getParcelasCompra(compraId: number): Promise<Parcela[]> {
  return api.get<Parcela[]>(`/compras/${compraId}/parcelas`);
}

/** Despesa já acertada: cancela a antiga e cria a nova com o valor corrigido. */
export function substituirCompra(compraId: number, valorParcela: number, chaveDeEnvio?: string): Promise<Compra> {
  const caminho = `/compras/${compraId}/substituir`;
  const corpo = { valor_parcela: valorParcela };
  if (chaveDeEnvio) return api.postWithHeaders<Compra>(caminho, corpo, { 'Idempotency-Key': chaveDeEnvio });
  return api.post<Compra>(caminho, corpo);
}

/** Compra paga por mais de um meio: uma despesa por meio, numa transação só. */
export function createCompraEmGrupo(input: CompraEmGrupoInput, chaveDeEnvio?: string): Promise<{ grupo_id: string; total: number; partes: Compra[] }> {
  const caminho = '/compras/grupos';
  if (chaveDeEnvio) return api.postWithHeaders(caminho, input, { 'Idempotency-Key': chaveDeEnvio });
  return api.post(caminho, input);
}

export function getCompraEmGrupo(grupoId: string): Promise<CompraEmGrupo> {
  return api.get<CompraEmGrupo>(`/compras/grupos/${grupoId}`);
}

/** Exclui todas as partes (a que já entrou num acerto gera estorno). */
/** Edita o conjunto: campos comuns em todas as partes; cada meio pelo id da despesa (sem id = parte nova). */
export function updateCompraEmGrupo(
  grupoId: string,
  input: Omit<CompraEmGrupoInput, 'meios'> & { meios: (CompraEmGrupoInput['meios'][number] & { id?: number })[] }
): Promise<{ grupo_id: string; total: number; partes: Compra[] }> {
  return api.put(`/compras/grupos/${grupoId}`, input);
}

export function deleteCompraEmGrupo(grupoId: string): Promise<void> {
  return api.delete<void>(`/compras/grupos/${grupoId}`);
}

/** O que muda nas despesas que entram se forem juntadas; a principal manda. Sem gravar. */
export function getPreviaDeJuntar(ids: number[], principalId: number): Promise<PreviaDeJuntar> {
  return api.get<PreviaDeJuntar>(`/compras/grupos/juntar/previa?ids=${ids.join(',')}&principal=${principalId}`);
}

export function juntarCompras(
  corpo: { compra_ids: number[]; principal_id: number },
  chaveDeEnvio?: string
): Promise<{ grupo_id: string }> {
  const caminho = '/compras/grupos/juntar';
  if (chaveDeEnvio) return api.postWithHeaders(caminho, corpo, { 'Idempotency-Key': chaveDeEnvio });
  return api.post(caminho, corpo);
}
