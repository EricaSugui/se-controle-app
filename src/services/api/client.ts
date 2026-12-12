import { definirManutencao, ehErroDeManutencao } from '@/src/utils/manutencao';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL;

// Erro da API com o status e o código que o backend manda (ex.: pdf_com_senha)
export type ErroApi = Error & { status?: number; codigo?: string; titulo?: string };

function erroDaApi(mensagem: string, status: number, codigo?: string, titulo?: string): ErroApi {
  const erro: ErroApi = new Error(mensagem);
  erro.status = status;
  if (codigo) erro.codigo = codigo;
  if (titulo) erro.titulo = titulo;
  return erro;
}

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  // Diz ao back o que este app sabe tratar. Sem moeda-por-casa, as casas que não são em reais não vêm;
  // sem estorno, estornos já registrados não vêm como candidatos de uma entrada do extrato;
  // sem conciliacao-multipla, a linha com várias despesas aparece só com a primeira
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'X-App-Suporta': 'moeda-por-casa, estorno, pagamento-de-acerto, transferencia-entre-contas, conciliacao-multipla, conta-com-moeda, espaco-por-moeda, carteira' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: { ...headers, ...(options?.headers as Record<string, string>) },
  });

  if (!response.ok) {
    if (response.status === 401) onUnauthorized?.();
    
    const corpo = await response.json().catch(() => null) as { erro?: string; codigo?: string; titulo?: string } | null;
    // gravação recusada pela manutenção: a faixa aparece já, sem esperar a próxima conferência
    if (ehErroDeManutencao(response.status, corpo?.codigo)) definirManutencao({ ativa: true, mensagem: corpo?.erro ?? null });
    throw erroDaApi(corpo?.erro ?? `${response.status} ${response.statusText} — ${path}`, response.status, corpo?.codigo, corpo?.titulo);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

async function requestBinary(path: string): Promise<{ data: ArrayBuffer; filename: string | null }> {
  const headers: Record<string, string> = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  const response = await fetch(`${BASE_URL}${path}`, { headers });
  if (!response.ok) {
    if (response.status === 401) onUnauthorized?.();
    
    const corpo = await response.json().catch(() => null) as { erro?: string; codigo?: string; titulo?: string } | null;
    throw erroDaApi(corpo?.erro ?? `${response.status} ${response.statusText} — ${path}`, response.status, corpo?.codigo, corpo?.titulo);
  }

  const disposition = response.headers.get('Content-Disposition');
  const filename = disposition?.match(/filename="?([^"]+)"?/)?.[1] ?? null;
  return { data: await response.arrayBuffer(), filename };
}

export const api = {
  get: <T>(path: string, headers?: Record<string, string>) => request<T>(path, headers ? { headers } : undefined),
  post: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PATCH', body: body !== undefined ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'DELETE', body: body !== undefined ? JSON.stringify(body) : undefined }),
  postWithHeaders: <T>(path: string, body: unknown, headers: Record<string, string>) =>
    request<T>(path, {
      method: 'POST',
      body: JSON.stringify(body),
      headers,
    }),
  getBinary: (path: string) => requestBinary(path),
};
