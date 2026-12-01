import { api } from './client';
import { caminhoDaExportacao } from '../../utils/comprovantes';
import type { Comprovante, ComprovanteEnviado, ComprovanteSugestao, SugestoesDoComprovante } from '../../types';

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
  /** Padrão no servidor: privado. */
  visibilidade?: 'privado' | 'casa';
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

/** Tira dos Arquivados e volta para a lista. */
export function desarquivarComprovante(id: number): Promise<Comprovante> {
  return api.post<Comprovante>(`/comprovantes/${id}/desarquivar`, {});
}

/** Apaga o arquivo e os dados lidos da nota para sempre (a despesa continua). Não tem volta. */
export function descartarComprovante(id: number): Promise<void> {
  return api.delete<void>(`/comprovantes/${id}/definitivo`);
}

/** Preferência da pessoa nesta casa: a visibilidade dos próximos envios. */
export function getPreferenciaDeComprovantes(casaId: number): Promise<{ visibilidade_padrao: 'privado' | 'casa' }> {
  return api.get(`/comprovantes/preferencia?casa_id=${casaId}`);
}

export function definirPreferenciaDeComprovantes(casaId: number, visibilidade: 'privado' | 'casa'): Promise<{ visibilidade_padrao: 'privado' | 'casa' }> {
  return api.put(`/comprovantes/preferencia?casa_id=${casaId}`, { visibilidade_padrao: visibilidade });
}

/** Compartilhar com a casa ou voltar para privado (só quem enviou). */
export function definirVisibilidadeDoComprovante(id: number, visibilidade: 'privado' | 'casa'): Promise<Comprovante> {
  return api.put<Comprovante>(`/comprovantes/${id}/visibilidade`, { visibilidade });
}

/** Arquivar (antes "excluir"): sai da lista e fica em Arquivados; o arquivo continua guardado. */
export function excluirComprovante(id: number): Promise<void> {
  return api.delete<void>(`/comprovantes/${id}`);
}

/** Despesas da casa que combinam com a nota, e o que a nota diz para abrir uma nova (C2). */
export function getSugestoesDoComprovante(id: number): Promise<SugestoesDoComprovante> {
  return api.get<SugestoesDoComprovante>(`/comprovantes/${id}/sugestoes`);
}

/** Pacote para o contador: ZIP com os arquivos originais e um índice em CSV (C3). */
export function baixarPacoteDeComprovantes(casaId: number, de: string, ate: string, incluirArquivados = false): Promise<{ data: ArrayBuffer; filename: string | null }> {
  return api.getBinary(caminhoDaExportacao(casaId, de, ate, incluirArquivados));
}
