import { api } from './client';
import { caminhoDaExportacao } from '../../utils/comprovantes';
import type { Comprovante, ComprovanteEnviado, ComprovanteSugestao, SugestoesDoComprovante } from '../../types';

// Comprovantes (P3, C1). O arquivo vai em base64 e é guardado no S3 pelo
// back; para ver, o back devolve um link temporário (5 minutos).

export type FiltroComprovantes = { casaId: number; compraId?: number; caixa?: boolean; ligados?: boolean; inativos?: boolean; etiqueta?: string };

export function getComprovantes(f: FiltroComprovantes): Promise<Comprovante[]> {
  const params = new URLSearchParams({ casa_id: String(f.casaId) });
  if (f.compraId !== undefined) params.set('compra_id', String(f.compraId));
  if (f.caixa) params.set('caixa', 'true');
  if (f.ligados) params.set('ligados', 'true');
  if (f.inativos) params.set('inativos', 'true');
  if (f.etiqueta) params.set('etiqueta', f.etiqueta);
  return api.get<Comprovante[]>(`/comprovantes?${params}`);
}

export function enviarComprovante(input: {
  casa_id: number;
  compra_id?: number | null;
  nome_arquivo?: string | null;
  conteudo_base64: string;
  /** Padrão no servidor: privado. */
  visibilidade?: 'privado' | 'casa';
  /** Se parecer repetido, o servidor não guarda e responde 409 (codigo "comprovante_repetido" ou "comprovante_apagado"). */
  perguntar_repetido?: boolean;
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

/**
 * Lê a nota (OCR) e salva o que achou nos campos vazios; devolve o comprovante "a conferir". A imagem
 * vai à Microsoft (Azure). Uma leitura por nota, só quem enviou. Responde 503 com codigo
 * "leitura_indisponivel" se o ambiente não tem a leitura ligada.
 */
export function lerNotaDoComprovante(id: number): Promise<Comprovante> {
  return api.post<Comprovante>(`/comprovantes/${id}/ler`, {});
}

/** Tudo o que a pessoa enviou, inclusive em casas de onde saiu. */
export function getMeusComprovantes(): Promise<Comprovante[]> {
  return api.get<Comprovante[]>('/comprovantes/meus');
}

/** ZIP com o que a pessoa enviou; sem casa, de todas. */
export function baixarMeusComprovantes(casaId?: number): Promise<{ data: ArrayBuffer; filename: string | null }> {
  return api.getBinary(`/comprovantes/meus/exportacao${casaId === undefined ? '' : `?casa_id=${casaId}`}`);
}

/** O que vale para quem está usando: enviar e ler a nota. Back antigo não manda `envio`. */
export function getRecursosDeComprovantes(): Promise<{ leitura: boolean; envio?: boolean }> {
  return api.get('/comprovantes/recursos');
}

/** Apaga o que a leitura preencheu (antes de a pessoa conferir). */
export function descartarLeituraDoComprovante(id: number): Promise<Comprovante> {
  return api.delete<Comprovante>(`/comprovantes/${id}/leitura`);
}

/** As etiquetas que a pessoa já usou (só as dela), da mais usada para a menos. Sem casa: de todas. */
export function getEtiquetasUsadas(f: { casaId?: number; soAtivos?: boolean } = {}): Promise<{ etiqueta: string; total: number }[]> {
  const params = new URLSearchParams();
  if (f.casaId !== undefined) params.set('casa_id', String(f.casaId));
  if (f.soAtivos) params.set('ativos', 'true');
  return api.get(`/comprovantes/etiquetas?${params}`);
}

/** Define as etiquetas do comprovante (a lista inteira; só quem enviou). */
export function definirEtiquetasDoComprovante(id: number, etiquetas: string[]): Promise<Comprovante> {
  return api.put<Comprovante>(`/comprovantes/${id}/etiquetas`, { etiquetas });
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
export function baixarPacoteDeComprovantes(
  casaId: number,
  de: string,
  ate: string,
  opcoes: { incluirArquivados?: boolean; etiquetas?: string[]; pastas?: boolean } = {}
): Promise<{ data: ArrayBuffer; filename: string | null }> {
  return api.getBinary(caminhoDaExportacao(casaId, de, ate, opcoes.incluirArquivados ?? false, opcoes.etiquetas ?? [], opcoes.pastas ?? false));
}
