// Chave de idempotência dos lançamentos (docs/planos/idempotencia-lancamentos.md,
// no workspace). O app manda um UUID em `Idempotency-Key`; se a resposta se
// perder e a pessoa tocar em salvar de novo, o back devolve o lançamento já
// gravado em vez de criar outro. A chave não é segredo: só identifica o envio.

/** UUID v4 sem biblioteca: o Android não traz crypto.randomUUID. */
export function novoUuid(): string {
  const bytes = new Uint8Array(16);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
  return `${h.slice(0, 4).join('')}-${h.slice(4, 6).join('')}-${h.slice(6, 8).join('')}-${h.slice(8, 10).join('')}-${h.slice(10).join('')}`;
}

// JSON com as chaves em ordem: o mesmo conteúdo dá sempre o mesmo texto.
function estavel(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(estavel).join(',')}]`;
  if (v !== null && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${estavel(o[k])}`).join(',')}}`;
  }
  return JSON.stringify(v) ?? 'null';
}

/**
 * Guarda a chave de UM lançamento em andamento. `obter(conteudo)` devolve a
 * mesma chave enquanto o conteúdo não muda (erro de rede, nova tentativa) e
 * gera outra quando a pessoa muda os dados. `renovar()` depois de salvar e ao
 * abrir o formulário de novo.
 */
export class ChaveDeEnvio {
  private chave: string | null = null;
  private conteudo: string | null = null;

  obter(conteudo: unknown): string {
    const texto = estavel(conteudo);
    if (this.chave === null || this.conteudo !== texto) {
      this.chave = novoUuid();
      this.conteudo = texto;
    }
    return this.chave;
  }

  renovar(): void {
    this.chave = null;
    this.conteudo = null;
  }
}

/** Texto do erro ao salvar: sem resposta do servidor, o lançamento pode ter sido gravado. */
export function mensagemDeErroAoSalvar(e: unknown): string {
  const erro = e as { status?: number; message?: string };
  if (typeof erro?.status === 'number') return erro.message ?? 'Não foi possível salvar.';
  return 'Não deu para confirmar se foi salvo (sem resposta do servidor). Toque em Salvar de novo: não grava em duplicidade.';
}
