import { api } from './client';
import type { Comprovante, ComprovanteEnviado, ComprovanteSugestao } from '../../types';

// Comprovantes (P3, C1). O arquivo vai em base64 e é guardado no S3 pelo
// back; para ver, o back devolve um link temporário (5 minutos).

export type FiltroComprovantes = { casaId: number; compraId?: number; caixa?: boolean; inativos?: boolean };

export function getComprovantes(f: FiltroComprovantes): Promise<Comprovante[]> {
  const params = new URLSearchParams({ casa_id: String(f.casaId) });
  if (f.compraId !== undefined) params.set('compra_id', String(f.compraId));
  if (f.caixa) params.set('caixa', 'true');
  if (f.inativos) params.set('inativos', 'true');
  return api.get<Comprovante[]>(`/comprovantes?${params}`);
}

export function enviarComprovante(input: {
  casa_id: number;
  compra_id?: number | null;
  nome_arquivo?: string | null;
  conteudo_base64: string;
} & ComprovanteSugestao): Promise<ComprovanteEnviado> {
  return api.post<ComprovanteEnviado>('/comprovantes', input);
}

/** Link temporário para ver o arquivo original (5 minutos). */
export function getLinkDoComprovante(id: number): Promise<{ url: string }> {
  return api.get<{ url: string }>(`/comprovantes/${id}/arquivo`);
}

export function atualizarComprovante(id: number, sugestao: ComprovanteSugestao): Promise<Comprovante> {
  return api.put<Comprovante>(`/comprovantes/${id}`, sugestao);
}

/** compraId null devolve o comprovante para a caixa de entrada. */
export function ligarComprovante(id: number, compraId: number | null): Promise<Comprovante> {
  return api.put<Comprovante>(`/comprovantes/${id}/compra`, { compra_id: compraId });
}

/** "Excluir" desativa; o arquivo original continua guardado. */
export function excluirComprovante(id: number): Promise<void> {
  return api.delete<void>(`/comprovantes/${id}`);
}
