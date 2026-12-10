import { api } from './client';

// Contrato 3.61.0: público e sem dados. O back de antes responde 404 (quem chama ignora).
export function getManutencao(): Promise<{ ativa: boolean; mensagem: string | null; desde: string | null }> {
  return api.get('/health/manutencao');
}
