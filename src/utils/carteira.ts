// Carteira de dinheiro vivo: o que a tela de despesa oferece e o que mostra.
// A conta 'dinheiro' vem do back só para quem é titular ou foi autorizado.

import type { AjusteDaCarteira, CartaoConta, FormaPagamento, SaqueOuDeposito, SaqueOuDepositoInput, TipoDeSaque } from '@/src/types';
import { formatCurrency } from './formatters';

export const ehCarteira = (conta: Pick<CartaoConta, 'tipo'> | undefined): boolean => conta?.tipo === 'dinheiro';

/** No seletor de conta só entra a própria carteira; a dos outros é "dinheiro de quem?". */
export function contasDoSeletor(contas: CartaoConta[]): CartaoConta[] {
  return contas.filter((c) => !ehCarteira(c) || c.papel === 'titular');
}

/** A própria carteira e as de pessoas da casa que autorizaram. Contas já na moeda da casa. */
export function carteirasDaDespesa(contas: CartaoConta[], membrosIds: number[]) {
  const carteiras = contas.filter(ehCarteira);
  return {
    minha: carteiras.find((c) => c.papel === 'titular') ?? null,
    deOutros: carteiras.filter((c) => c.papel === 'gestor' && membrosIds.includes(c.titular_id)),
  };
}

type FormaParaConta = Pick<FormaPagamento, 'nome' | 'usa_carteira' | 'aceita_carteira'>;

/**
 * As contas que combinam com a forma de pagamento, escolhida antes da conta: crédito mostra os
 * cartões; débito, PIX e boleto, as contas correntes (o boleto também a carteira, se o back aceita:
 * pago em dinheiro na lotérica); dinheiro, as carteiras. Sem forma, ou outra forma, todas menos as carteiras.
 */
export function contasDaForma(forma: FormaParaConta | undefined, contas: CartaoConta[]): CartaoConta[] {
  if (forma?.usa_carteira) return contas.filter(ehCarteira);
  const carteiras = forma?.aceita_carteira ? contas.filter(ehCarteira) : [];
  const grupo = grupoDaForma(forma);
  if (grupo === 'cartao') return contas.filter((c) => c.tipo === 'credito');
  if (grupo === 'conta') return [...contas.filter((c) => c.tipo === 'debito'), ...carteiras];
  return [...contas.filter((c) => !ehCarteira(c)), ...carteiras];
}

/** Formas que o app reconhece pelo nome; as outras (e nenhuma) mostram todas as contas. */
function grupoDaForma(forma: FormaParaConta | undefined): 'cartao' | 'conta' | null {
  const nome = semAcento(forma?.nome ?? '');
  if (nome.includes('credito')) return 'cartao';
  if (['debito', 'pix', 'boleto', 'transfer'].some((n) => nome.includes(n))) return 'conta';
  return null;
}

/**
 * A conta que fica ao trocar a forma: a escolhida, se combina com a forma nova; senão, a única
 * que combina (cartão ou conta, nunca a carteira por conta própria); senão, nenhuma. Em dinheiro,
 * sem carteira escolhida, o back põe a de quem lança.
 */
export function contaAoTrocarForma(
  contaId: number | null,
  forma: FormaParaConta | undefined,
  contas: CartaoConta[]
): number | null {
  const lista = contasDaForma(forma, contas);
  if (contaId !== null && lista.some((c) => c.id === contaId)) return contaId;
  if (grupoDaForma(forma) === null) return null;
  return lista.length === 1 && !ehCarteira(lista[0]) ? lista[0].id : null;
}

/** Rótulo do campo da conta, depois da forma: "Cartão" no crédito, "Conta" nas outras. */
export function rotuloDaContaDaForma(forma: FormaParaConta | undefined): string {
  const grupo = grupoDaForma(forma);
  return grupo === 'cartao' ? 'Cartão' : grupo === 'conta' ? 'Conta' : 'Cartão/conta';
}

/** A forma escolhida aceita esta conta? Sem conta, sempre. */
export function formaAceitaConta(forma: FormaParaConta | undefined, conta: CartaoConta | undefined): boolean {
  return !conta || contasDaForma(forma, [conta]).length === 1;
}

export const AVISO_SALDO_NEGATIVO = 'Saldo negativo: falta lançar um saque ou uma entrada, ou corrigir o valor na mão.';

/**
 * Antes de guardar um novo valor na mão: o quanto ele difere do que está
 * lançado. null sem saldo anterior ou quando os dois batem.
 */
export function textoDaDiferenca(saldo: number | null, naMao: number | null, moeda: string): string | null {
  if (saldo === null || naMao === null) return null;
  const diferenca = Math.round((naMao - saldo) * 100) / 100;
  if (diferenca === 0) return null;
  const quanto = formatCurrency(Math.abs(diferenca), moeda);
  return `Pelo que está lançado, seriam ${formatCurrency(saldo, moeda)}. ${diferenca < 0 ? 'Faltam' : 'Sobram'} ${quanto}.`;
}

/** O que uma correção do valor na mão mudou, para o histórico. */
export function textoDoAjuste(a: Pick<AjusteDaCarteira, 'valor_novo' | 'esperado' | 'diferenca'>, moeda: string): string {
  const novo = formatCurrency(a.valor_novo, moeda);
  if (a.esperado === null || a.diferenca === null) return `Primeiro valor: ${novo}`;
  if (a.diferenca === 0) return `${novo}, batia com o lançado`;
  const quanto = formatCurrency(Math.abs(a.diferenca), moeda);
  return `${novo} (esperado ${formatCurrency(a.esperado, moeda)}: ${a.diferenca < 0 ? 'faltavam' : 'sobravam'} ${quanto})`;
}

// quem lança depois de corrigir descontaria o mesmo gasto duas vezes
export const LANCE_ANTES_DE_GUARDAR = 'Se lembrar de algum gasto ou entrada, lance antes de guardar.';

/** Contas do banco que podem entrar num saque ou depósito: as que a pessoa cadastrou ou gerencia, na moeda. */
export function contasParaSaque(contas: CartaoConta[], moeda: string): CartaoConta[] {
  return contas.filter(
    (c) => (c.tipo === 'debito' || c.tipo === 'aplicacao') && c.ativo && c.papel !== null && (c.moeda ?? 'BRL') === moeda
  );
}

export function lancamentoDoSaque(
  tipo: TipoDeSaque,
  carteiraId: number,
  contaId: number,
  valor: number,
  data: string
): SaqueOuDepositoInput {
  const [origem, destino] = tipo === 'saque' ? [contaId, carteiraId] : [carteiraId, contaId];
  return { conta_origem_id: origem, conta_destino_id: destino, valor, data };
}

export function rotuloDoSaque(r: Pick<SaqueOuDeposito, 'tipo' | 'conta_nome'>): string {
  const conta = r.conta_nome ?? 'outra conta';
  return r.tipo === 'saque' ? `Saque de ${conta}` : `Depósito em ${conta}`;
}

/** A data cai antes do valor na mão: o lançamento já está contado nele. */
export function antesDoValorNaMao(carteira: Pick<CartaoConta, 'saldo_base_data'>, data: string): boolean {
  return !!data && !!carteira.saldo_base_data && data < carteira.saldo_base_data.slice(0, 10);
}

/** Data de hoje no aparelho, AAAA-MM-DD. */
export function hojeLocal(agora: Date = new Date()): string {
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;
}

/**
 * Quanto a carteira vai ficar com este gasto, se ficar negativa. Só quando o
 * gasto desconta já: data entre o dia do valor na mão e hoje.
 */
export function ficaNegativa(carteira: CartaoConta | null | undefined, valor: number | null, data: string, hoje: string): number | null {
  if (!carteira || carteira.saldo_atual == null || !carteira.saldo_base_data || valor === null) return null;
  if (data < carteira.saldo_base_data.slice(0, 10) || data > hoje) return null;
  const depois = Math.round((carteira.saldo_atual - valor) * 100) / 100;
  return depois < 0 ? depois : null;
}

const NOMES_FORMA_POR_TIPO: Record<CartaoConta['tipo'], string> = {
  credito: 'credito',
  debito: 'debito',
  aplicacao: 'aplicacao',
  dinheiro: 'dinheiro',
};

const semAcento = (nome: string) => nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * A forma de pagamento que combina com a conta: carteira é "dinheiro"; cartão de crédito,
 * "crédito"; conta de débito, "débito". Sem correspondência, nenhuma (a forma que já estava vale).
 */
export function formaDaConta<F extends { id: number; nome: string; usa_carteira?: boolean }>(
  conta: Pick<CartaoConta, 'tipo'> | undefined,
  formas: F[]
): F | undefined {
  if (!conta) return undefined;
  return formas.find((forma) => (ehCarteira(conta) ? forma.usa_carteira === true : semAcento(forma.nome) === NOMES_FORMA_POR_TIPO[conta.tipo]));
}
