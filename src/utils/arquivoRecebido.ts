// "Compartilhar para o Tenência" (só no app Android): o arquivo que chegou pelo
// menu de compartilhar de outro app espera aqui, só na memória, até a pessoa
// escolher se é extrato (ou fatura) ou comprovante. Nada é gravado no aparelho.

import { useSyncExternalStore } from 'react';

export type ArquivoRecebido = {
  /** content:// do app que compartilhou; vale enquanto o Tenência está aberto */
  uri: string;
  nome: string;
  tipo: string | null;
  tamanho: number | null;
};

export type DestinoDoRecebido = 'extrato' | 'comprovante';

let atual: ArquivoRecebido | null = null;
const ouvintes = new Set<() => void>();

function avisar() {
  ouvintes.forEach((ouvinte) => ouvinte());
}

export function guardarRecebido(arquivo: ArquivoRecebido | null): void {
  atual = arquivo;
  avisar();
}

export function arquivoRecebido(): ArquivoRecebido | null {
  return atual;
}

export function esquecerRecebido(): void {
  guardarRecebido(null);
}

export function useArquivoRecebido(): ArquivoRecebido | null {
  return useSyncExternalStore(
    (ouvinte) => {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },
    () => atual,
    () => null
  );
}

const EXTRATO = /\.(ofx|txt|csv|xls|xlsx|ods)$/i;
const IMAGEM = /^image\//;

/** O destino mais provável, para vir marcado: planilha e OFX são extrato; foto é comprovante; PDF, nenhum. */
export function destinoProvavel(arquivo: Pick<ArquivoRecebido, 'nome' | 'tipo'>): DestinoDoRecebido | null {
  if (EXTRATO.test(arquivo.nome)) return 'extrato';
  if (arquivo.tipo && IMAGEM.test(arquivo.tipo)) return 'comprovante';
  return null;
}

/** Nome para mostrar e enviar: o informado pelo outro app ou o fim do endereço. */
export function nomeDoRecebido(original: string | null, uri: string): string {
  if (original && original.trim()) return original.trim();
  const fim = decodeURIComponent(uri.split('/').pop() ?? '').trim();
  return fim || 'arquivo';
}
