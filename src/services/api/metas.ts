import { api } from './client';
import type { Meta, MetaInput } from '../../types';

export function getMetas(): Promise<Meta[]> {
  return api.get<Meta[]>('/metas');
}

export function getMeta(id: number): Promise<Meta> {
  return api.get<Meta>(`/metas/${id}`);
}

export function createMeta(input: MetaInput, chaveDeEnvio?: string): Promise<Meta> {
  if (chaveDeEnvio) return api.postWithHeaders<Meta>('/metas', input, { 'Idempotency-Key': chaveDeEnvio });
  return api.post<Meta>('/metas', input);
}

export function updateMeta(id: number, input: MetaInput): Promise<Meta> {
  return api.put<Meta>(`/metas/${id}`, input);
}

export function deleteMeta(id: number): Promise<void> {
  return api.delete<void>(`/metas/${id}`);
}
