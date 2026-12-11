// Regras de tela da importação de extrato (P4a). Plano: se-controle-workspace,
// docs/planos/importacao-extrato-p4a.md, seções 5 e 8.

import { situacaoDosVinculos } from './vinculosDaLinha';
import { rotuloDaFatura, textoDaOutraPonta } from './pagamentoDeFatura';
import { situacaoCurta,textoDoOutroLado, tituloDaTransferencia, tituloDoPar } from './transferencia';
import type {
  CandidatoMovimento,
  DecisaoMovimento,
  DecisaoMovimentoInput,
  ExclusaoImportacao,
  ImportacaoExtrato,
  LancamentoDaImportacao,
  MotivoSemLancamento,
  MovimentoRevisao,
  ParDeFatura,
  ParDeTransferencia,
  PreviaExclusaoImportacao,
  SugestaoMovimento,
} from '../types';
import { MOEDAS_ESTRANGEIRAS, type CamposMoeda } from './moeda';

export const ROTULO_MOTIVO: Record<MotivoSemLancamento, string> = {
  fatura: 'Pagamento de fatura do cartão',
  transferencia: 'Transferência entre contas próprias',
  estorno: 'Estorno ou reembolso',
  outro: 'Outro motivo',
  divida: 'Crédito de dívida',
};

const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export const ehSaida = (m: Pick<MovimentoRevisao, 'valor'>) => Number(m.valor) < 0;

/** Data em que o dinheiro realmente se moveu: a do Pix, quando o banco informa. */
export const dataReal = (m: Pick<MovimentoRevisao, 'data_original' | 'data_lancamento'>) =>
  m.data_original ?? m.data_lancamento;

export function perguntaDoMovimento(m: Pick<MovimentoRevisao, 'valor'>): string {
  return ehSaida(m) ? 'Vamos entender para onde foi.' : 'Vamos entender de onde veio.';
}

/** Quem recebeu ou pagou, por extenso quando o banco traz; senão a descrição. */
export const tituloDoMovimento = (m: Pick<MovimentoRevisao, 'contraparte' | 'descricao'>) =>
  m.contraparte?.trim() || m.descricao;

/**
 * Próxima linha pendente depois da atual, na ordem da lista; volta ao começo
 * se precisar. null quando não sobrou nenhuma além da atual.
 */
export function proximoPendente(movimentos: Pick<MovimentoRevisao, 'id' | 'status'>[], atualId: number | null): number | null {
  const pendentes = movimentos.filter((m) => m.status === 'pendente' && m.id !== atualId);
  if (pendentes.length === 0) return null;
  const posicaoAtual = movimentos.findIndex((m) => m.id === atualId);
  const depois = pendentes.find((m) => movimentos.findIndex((x) => x.id === m.id) > posicaoAtual);
  return (depois ?? pendentes[0]).id;
}

export type PreValoresDespesa = {
  valorParcela: number;
  data: string;
  descricao: string;
  cartaoContaId: number;
  /** Fatura: linha "Parcela 5 de 12" cria a compra com as 12 parcelas. */
  totalParcelas?: string;
  casaId?: number | null;
  pessoaId?: number | null;
  categoriaId?: number | null;
  formaPagamentoId?: number | null;
} & Partial<CamposMoeda>;

export type PreValoresReceita = {
  valorLiquido: number;
  data: string;
  observacao: string;
  contaDestino: number;
  casaId?: number | null;
  pessoaId?: number | null;
  origemId?: number | null;
} & Partial<CamposMoeda>;

const definido = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null)) as Partial<T>;

const normalizar = (texto: string | null | undefined) =>
  (texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

/**
 * Forma de pagamento que o extrato indica: PIX quando o banco fala em Pix,
 * Boleto quando fala em boleto, e Débito para o resto do que sai da conta.
 * Procura pelo nome no catálogo; null se o catálogo não tiver.
 */
export function formaPagamentoDoMovimento(
  m: Pick<MovimentoRevisao, 'acao' | 'tipo_banco' | 'descricao'>,
  formas: { id: number; nome: string; ativo?: boolean }[],
  contaTipo: string | null = null
): number | null {
  const texto = normalizar(`${m.acao ?? ''} ${m.tipo_banco ?? ''} ${m.descricao}`);
  // na fatura do cartão de crédito, tudo é Crédito
  const alvo = contaTipo === 'credito' ? 'CREDITO' : /\bPIX\b/.test(texto) ? 'PIX' : /\bBOLETO\b/.test(texto) ? 'BOLETO' : 'DEBITO';
  return formas.find((f) => f.ativo !== false && normalizar(f.nome) === alvo)?.id ?? null;
}

/** Formulário de despesa já com o que o extrato e a sugestão dizem. */
export function preValoresDespesa(
  m: MovimentoRevisao,
  contaId: number,
  sugestao?: SugestaoMovimento | null,
  formas: { id: number; nome: string; ativo?: boolean }[] = [],
  contaTipo: string | null = null
): PreValoresDespesa {
  const p = sugestao && sugestao.decisao === 'compra' ? sugestao.preenchimento : {};
  return {
    valorParcela: Math.abs(Number(m.valor)),
    data: dataReal(m),
    descricao: p.descricao?.trim() || tituloDoMovimento(m),
    cartaoContaId: contaId,
    ...(m.parcela_total && m.parcela_total > 1 ? { totalParcelas: String(m.parcela_total) } : {}),
    ...moedaDaLinha(m, contaTipo),
    ...definido({
      casaId: p.casa_id,
      pessoaId: p.pessoa_id,
      categoriaId: p.categoria_id,
      // o que você escolheu da última vez vale mais que a regra
      formaPagamentoId: p.forma_pagamento_id ?? formaPagamentoDoMovimento(m, formas, contaTipo),
    }),
  };
}

/**
 * Linha com valor em outra moeda (fatura do Itaú: "USD 20,00 (cotação ...)"):
 * a despesa nasce com o dólar e a conversão já confirmada pelo banco (P2b).
 * Só à vista: parcela em outra moeda ainda não existe.
 */
export function moedaDaLinha(
  m: Pick<MovimentoRevisao, 'moeda_original' | 'valor_original' | 'parcela_total'>,
  contaTipo: string | null
): Partial<CamposMoeda> {
  const moeda = MOEDAS_ESTRANGEIRAS.find((x) => x.codigo === m.moeda_original)?.codigo;
  if (!moeda || !m.valor_original || (m.parcela_total ?? 1) > 1) return {};
  return {
    moedaOriginal: moeda,
    valorOriginal: m.valor_original,
    conversao: 'confirmada',
    conversaoFonte: contaTipo === 'credito' ? 'fatura' : 'extrato',
  };
}

/** "Parcela 5 de 12", quando a linha é de fatura parcelada. */
export function textoParcela(m: Pick<MovimentoRevisao, 'parcela_numero' | 'parcela_total'>): string | null {
  return m.parcela_numero && m.parcela_total ? `Parcela ${m.parcela_numero} de ${m.parcela_total}` : null;
}

/**
 * Decisão de ligar a linha a uma compra: na fatura parcelada, a parcela que
 * a linha representa (a compra recém-criada ou a candidata).
 */
export function decisaoDeCompra(compraId: number, m: Pick<MovimentoRevisao, 'parcela_numero'>, parcela?: number | null) {
  const numero = parcela ?? m.parcela_numero ?? null;
  return numero ? { compra_id: compraId, parcela: numero } : { compra_id: compraId };
}

/**
 * Decisão de ligar a linha a um registro que já existe. Numa entrada, o
 * candidato pode ser uma receita ou um estorno já registrado (que é uma
 * despesa negativa): quem diz é o tipo do candidato, não o sinal da linha.
 */
export function decisaoDoCandidato(
  c: Pick<CandidatoMovimento, 'tipo' | 'id' | 'parcela'>,
  m: Pick<MovimentoRevisao, 'parcela_numero'>
): DecisaoMovimentoInput {
  return c.tipo === 'compra' ? decisaoDeCompra(c.id, m, c.parcela) : { receita_id: c.id };
}

/** "Despesa", "Receita" ou "Estorno": o que o candidato é, para o título dele. */
export const rotuloDoCandidato = (c: Pick<CandidatoMovimento, 'tipo' | 'valor'>, saida: boolean) =>
  c.tipo === 'receita' ? 'Receita' : saida ? 'Despesa' : 'Estorno';

/** Texto curto de uma linha resolvida, na lista da revisão. */
export function resumoCurtoDaDecisao(d: DecisaoMovimento): string {
  if (d.tipo === 'sem_lancamento') return ROTULO_MOTIVO[d.motivo];
  if (d.tipo === 'acerto') return `Acerto · ${d.registro.de_nome} → ${d.registro.para_nome}`;
  if (d.tipo === 'transferencia') {
    const r = d.registro;
    const falta = situacaoCurta(r);
    return `${tituloDaTransferencia(r.sentido, r)}${falta ? ` · ${falta}` : ''}`;
  }
  if (d.tipo === 'receita') return `Receita${d.registro.origem_nome ? ` · ${d.registro.origem_nome}` : ''}`;
  if (d.tipo === 'compras') {
    const n = d.vinculos.length;
    return `${n} ${n === 1 ? 'despesa' : 'despesas'} · ${minuscula(situacaoDosVinculos(d.diferenca))}`;
  }
  const parcela = d.parcela && d.registro.total_parcelas ? ` · parcela ${d.parcela}/${d.registro.total_parcelas}` : '';
  const tipo = d.registro.estorno_de_id || d.registro.estorno_a_identificar ? 'Estorno' : 'Despesa';
  return `${tipo}${d.registro.categoria_nome ? ` · ${d.registro.categoria_nome}` : ''}${parcela}`;
}

/**
 * Sugestão que preenche o formulário quando a pessoa escolhe "Criar despesa"
 * (ou receita) direto, sem tocar na sugestão: a primeira do mesmo tipo (a
 * memória mais recente, ou juros e IOF em "Impostos e taxas").
 */
export function sugestaoParaFormulario(m: Pick<MovimentoRevisao, 'valor' | 'sugestoes'>): SugestaoMovimento | null {
  const tipo = ehSaida(m) ? 'compra' : 'receita';
  return m.sugestoes.find((s) => s.decisao === tipo) ?? null;
}

/** Formulário de receita já com o que o extrato e a sugestão dizem. */
export function preValoresReceita(m: MovimentoRevisao, contaId: number, sugestao?: SugestaoMovimento | null): PreValoresReceita {
  const p = sugestao && sugestao.decisao === 'receita' ? sugestao.preenchimento : {};
  return {
    valorLiquido: Number(m.valor),
    data: dataReal(m),
    observacao: p.observacao?.trim() || tituloDoMovimento(m),
    contaDestino: contaId,
    ...moedaDaLinha(m, null),
    ...definido({ casaId: p.casa_id, pessoaId: p.pessoa_id, origemId: p.origem_id }),
  };
}

type Nomes = {
  categoria?: (id: number) => string | undefined;
  casa?: (id: number) => string | undefined;
  origem?: (id: number) => string | undefined;
  /** Outra conta da mesma pessoa titular, para a transferência. */
  conta?: (id: number) => string | undefined;
  /** Pessoa titular da conta, quando é de outra pessoa (repasse). */
  repasseDe?: (id: number) => string | undefined;
};

/** Texto curto da sugestão, para a lista e o painel. */
export function textoSugestao(s: SugestaoMovimento, nomes: Nomes = {}, entrada = false, pares: ParDeTransferencia[] = [], paresDeFatura: ParDeFatura[] = []): string {
  switch (s.decisao) {
    case 'sem_lancamento': {
      const motivo = ROTULO_MOTIVO[s.motivo];
      // a outra ponta do mesmo pagamento (back 3.62.0)
      const par = s.par_movimento_id ? paresDeFatura.find((p) => p.movimento_id === s.par_movimento_id) : undefined;
      if (s.par_movimento_id) {
        const ponta = par ? textoDaOutraPonta(par) : 'a outra ponta do pagamento';
        return `${motivo}, junto com o ${ponta}${s.fatura ? ` (${rotuloDaFatura(s.fatura)})` : ''}`;
      }
      // a fatura que a saída paga, quando a escolha é clara (back 3.62.0)
      const fatura = s.fatura ? `: ${rotuloDaFatura(s.fatura)}` : '';
      return s.origem === 'memoria' ? `Como da última vez: ${motivo.toLowerCase()}${fatura}${s.nota ? ` (${s.nota})` : ''}` : `${motivo}${fatura}`;
    }
    case 'acerto':
      return 'Parece um pagamento de acerto já registrado';
    case 'transferencia': {
      if ('transferencia_id' in s) return 'Parece uma transferência já registrada pelo outro lado';
      if ('par_movimento_id' in s) {
        const par = pares.find((p) => p.movimento_id === s.par_movimento_id);
        return par ? `Par encontrado: ${tituloDoPar({ valor: entrada ? 1 : -1 }, par)}` : 'Par encontrado no extrato de outra conta';
      }
      const pessoa = s.conta_id != null ? nomes.repasseDe?.(s.conta_id) : undefined;
      const conta = pessoa ?? (s.conta_id != null ? nomes.conta?.(s.conta_id) : undefined);
      const tipo = pessoa ? 'repasse' : 'transferência';
      const lado = conta ? ` ${textoDoOutroLado(entrada ? 'de' : 'para', conta)}` : ' entre contas';
      return s.origem === 'memoria' ? `Como da última vez: ${tipo}${lado}` : `Parece ${tipo}${lado}`;
    }
    case 'vinculo':
      if (s.parcela) return `Parece a parcela ${s.parcela} de uma compra que você já lançou`;
      if (s.tipo === 'receita') return 'Parece uma receita que você já lançou';
      // numa entrada de dinheiro, a "despesa" é um estorno já registrado
      return entrada ? 'Parece um estorno que você já registrou' : 'Parece uma despesa que você já lançou';
    case 'compra': {
      const categoria = s.preenchimento.categoria_id ? nomes.categoria?.(s.preenchimento.categoria_id) : undefined;
      const casa = s.preenchimento.casa_id ? nomes.casa?.(s.preenchimento.casa_id) : undefined;
      const detalhe = [categoria, casa].filter(Boolean).join(', ');
      if (s.origem === 'juros') return `Despesa${categoria ? ` em ${categoria}` : ''} (juros, tarifa ou imposto)`;
      return `Como da última vez: despesa${detalhe ? ` (${detalhe})` : ''}`;
    }
    case 'receita': {
      const origem = s.preenchimento.origem_id ? nomes.origem?.(s.preenchimento.origem_id) : undefined;
      const casa = s.preenchimento.casa_id ? nomes.casa?.(s.preenchimento.casa_id) : undefined;
      const detalhe = [origem, casa].filter(Boolean).join(', ');
      return `Como da última vez: receita${detalhe ? ` (${detalhe})` : ''}`;
    }
  }
}

/** "19 novas · 19 já vistas (15 já resolvidas) · 19 linhas de saldo ignoradas". */
export function resumoDoLote(i: Pick<ImportacaoExtrato, 'total_novas' | 'total_ja_vistas' | 'total_ja_resolvidas' | 'total_saldos' | 'total_ilegiveis'>): string {
  const partes = [`${i.total_novas} ${i.total_novas === 1 ? 'nova' : 'novas'}`];
  if (i.total_ja_vistas > 0) {
    partes.push(
      `${i.total_ja_vistas} já ${i.total_ja_vistas === 1 ? 'vista' : 'vistas'}` +
        (i.total_ja_resolvidas > 0 ? ` (${i.total_ja_resolvidas} já ${i.total_ja_resolvidas === 1 ? 'resolvida' : 'resolvidas'})` : '')
    );
  }
  if (i.total_saldos > 0) partes.push(`${i.total_saldos} ${i.total_saldos === 1 ? 'linha' : 'linhas'} de saldo ignoradas`);
  if (i.total_ilegiveis > 0) partes.push(`${i.total_ilegiveis} que não deu para ler`);
  return partes.join(' · ');
}

type LoteDaLista = Pick<ImportacaoExtrato, 'total_novas' | 'cartao_conta_id' | 'fatura_vencimento'>;

/**
 * Importações que a pessoa vê. Um reenvio sem nada novo não pede ação: fica só
 * no sistema (é ele que permite reconhecer duplicados). Exceção: se for o único
 * registro de uma fatura, continua, porque é o caminho para a conferência.
 */
export function lotesVisiveis<T extends LoteDaLista>(lotes: T[]): T[] {
  const fatura = (l: T) => (l.fatura_vencimento ? `${l.cartao_conta_id}|${l.fatura_vencimento}` : null);
  const comLinhaNova = new Set(lotes.filter((l) => l.total_novas > 0).map(fatura));
  const mostradas = new Set<string>();
  return lotes.filter((l) => {
    if (l.total_novas > 0) return true;
    const chave = fatura(l);
    if (!chave || comLinhaNova.has(chave) || mostradas.has(chave)) return false;
    mostradas.add(chave);
    return true;
  });
}

/** Título e botão do quadro logo depois do envio. */
export function textoDoResultado(i: Pick<ImportacaoExtrato, 'total_novas' | 'total_lidas' | 'total_ja_resolvidas'>): { titulo: string; botao: string } {
  if (i.total_novas > 0) return { titulo: 'Extrato importado', botao: 'Revisar movimentos' };
  const pendentes = i.total_lidas - i.total_ja_resolvidas;
  return {
    titulo: 'Nada novo neste arquivo',
    botao: pendentes > 0 ? `Revisar ${pendentes} ${pendentes === 1 ? 'pendente' : 'pendentes'}` : 'Ver movimentos',
  };
}

/** Tira o prefixo "data:...;base64," que o FileReader do navegador põe. */
export function base64DoDataUrl(dataUrl: string): string {
  const virgula = dataUrl.indexOf(',');
  return dataUrl.startsWith('data:') && virgula >= 0 ? dataUrl.slice(virgula + 1) : dataUrl;
}

/** Limite do backend: 1 MB de arquivo. */
export const TAMANHO_MAXIMO_EXTRATO = 1024 * 1024;

// ---------------------------------------------------------------------------
// Excluir uma importação feita na conta errada (contrato 3.60.0). Plano:
// se-controle-workspace, docs/planos/excluir-importacao-e-senha.md, seção 2.
// ---------------------------------------------------------------------------

type LancamentoMarcavel = Pick<LancamentoDaImportacao, 'tipo' | 'id' | 'sugerida' | 'pode_excluir'>;

export const chaveDoLancamento = (l: Pick<LancamentoDaImportacao, 'tipo' | 'id'>) => `${l.tipo}:${l.id}`;

/** Os que vêm marcados: os sugeridos (na conta da importação e sem outra linha). */
export function marcadosDeInicio(lancamentos: LancamentoMarcavel[]): Set<string> {
  return new Set(lancamentos.filter((l) => l.sugerida && l.pode_excluir).map(chaveDoLancamento));
}

/** O corpo do DELETE: só os marcados que podem sair. */
export function escolhaParaExcluir(lancamentos: LancamentoMarcavel[], marcados: Set<string>): { compras: number[]; receitas: number[] } {
  const escolhidos = lancamentos.filter((l) => l.pode_excluir && marcados.has(chaveDoLancamento(l)));
  return {
    compras: escolhidos.filter((l) => l.tipo === 'compra').map((l) => l.id),
    receitas: escolhidos.filter((l) => l.tipo === 'receita').map((l) => l.id),
  };
}

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** O que acontece, em frases curtas, para a confirmação. */
export function efeitosDaExclusao(
  p: Pick<PreviaExclusaoImportacao, 'linhas_que_saem' | 'linhas_que_ficam' | 'transferencias' | 'pagamentos_de_acerto' | 'dividas'> & { lancamentos: unknown[] }
): string[] {
  const efeitos: string[] = [];
  efeitos.push(
    p.linhas_que_saem > 0
      ? `${contar(p.linhas_que_saem, 'linha do arquivo sai', 'linhas do arquivo saem')} da conta.`
      : 'Nenhuma linha sai da conta.'
  );
  if (p.linhas_que_ficam > 0) {
    efeitos.push(`${contar(p.linhas_que_ficam, 'linha fica', 'linhas ficam')}, porque também ${p.linhas_que_ficam === 1 ? 'veio' : 'vieram'} em outra importação desta conta.`);
  }
  if (p.transferencias > 0) {
    efeitos.push(`${contar(p.transferencias, 'transferência entre contas é desfeita', 'transferências entre contas são desfeitas')}: a linha da outra conta volta a ficar para revisar.`);
  }
  if (p.pagamentos_de_acerto > 0) {
    efeitos.push(p.pagamentos_de_acerto === 1
      ? 'O pagamento de acerto ligado a uma linha continua registrado.'
      : `Os ${p.pagamentos_de_acerto} pagamentos de acerto ligados às linhas continuam registrados.`);
  }
  if (p.dividas > 0) efeitos.push('As dívidas ligadas às linhas continuam; as parcelas voltam a seguir só a data.');
  if (p.lancamentos.length > 0) {
    efeitos.push('Despesas e receitas ligadas: as marcadas são excluídas junto; as desmarcadas ficam, só soltas do extrato.');
  }
  return efeitos;
}

/** "Importação excluída: 12 linhas saíram, 3 despesas e 1 receita excluídas, 1 despesa virou estorno." */
export function textoDaExclusao(r: ExclusaoImportacao): string {
  const partes = [`${contar(r.linhas_excluidas, 'linha saiu', 'linhas saíram')}`];
  const lancamentos = [
    r.compras_excluidas > 0 ? contar(r.compras_excluidas, 'despesa', 'despesas') : null,
    r.receitas_excluidas > 0 ? contar(r.receitas_excluidas, 'receita', 'receitas') : null,
  ].filter(Boolean);
  if (lancamentos.length > 0) {
    const total = r.compras_excluidas + r.receitas_excluidas;
    partes.push(`${lancamentos.join(' e ')} ${total === 1 ? 'excluída' : 'excluídas'}`);
  }
  if (r.compras_estornadas > 0) partes.push(`${contar(r.compras_estornadas, 'despesa virou estorno', 'despesas viraram estorno')} (já estava num acerto)`);
  if (r.transferencias_desfeitas > 0) partes.push(contar(r.transferencias_desfeitas, 'transferência desfeita', 'transferências desfeitas'));
  return `Importação excluída: ${partes.join(', ')}.`;
}
