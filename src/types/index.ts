export type ReceitaInput = {
  casa_id: number;
  pessoa_id: number | null;
  origem_id: number | null;
  observacao: string | null;
  valor_bruto: number | null;
  descontos: number | null;
  valor_liquido: number;
  data: string | null;
  competencia: string | null;
  receita_fixa_id?: number | null;
  competencia_referencia?: string | null; // MES-AA; exige receita_fixa_id
  // conta debito/aplicacao; em receita vinculada a fixa, chave OMITIDA herda
  // o default do contrato — null explícito significa "sem conta"
  conta_destino_id?: number | null;
  // P2b-2: receita em outra moeda. O oficial continua sendo valor_liquido,
  // em reais; valor_original é o líquido na moeda. No PUT, omitido mantém e
  // null limpa.
  moeda_original?: MoedaEstrangeira | null;
  valor_original?: number | null;
  conversao?: EstadoConversao | null;
  conversao_fonte?: FonteConversao | null;
};

export type Receita = ReceitaInput & {
  id: number;
  lancado_por_id: number | null;
  pessoa_nome: string | null;
  origem_nome: string | null;
  pode_editar: boolean;
  lancado_por_nome?: string | null; // contrato 3.59.0
  conta_destino_nome?: string | null;
  created_at: string;
};

export type OrigemReceita = {
  id: number;
  nome: string;
  ativo: boolean;
  created_at: string;
};

export type Usuario = {
  id: string;
  nome: string;
  email: string;
  grupoId?: string;
  admin_sistema: boolean;
  fuso_horario: string; // IANA, ex. America/Sao_Paulo
  casa_principal_id: number | null;
  // país onde mora (espaço por moeda): null = ainda não respondeu, o app pergunta; ausente = back antigo
  pais_residencia?: 'BR' | 'US' | 'JP' | null;
  // último dia em que abriu pelo app instalado na tela de início, por tipo de aparelho; ausente = back antigo
  app_instalado?: { iphone: string | null; ipad: string | null };
};

export type OnboardingPerfil = 'individual' | 'responsavel' | 'convidado';
export type OnboardingEtapa = 'intencao' | 'casa' | 'essencial' | 'primeiro_gasto' | 'resultado';
export type OnboardingStatus = 'not_started' | 'in_progress' | 'dismissed' | 'completed';

export type Onboarding = {
  pessoa_id: number;
  perfil: OnboardingPerfil | null;
  etapa_atual: OnboardingEtapa;
  status: OnboardingStatus;
  dispensado_em: string | null;
  concluido_em: string | null;
  created_at?: string;
  updated_at?: string;
};

export type Casa = {
  id: number;
  nome: string;
  ativo: boolean;
  usa_custeio: boolean;
  pessoal?: boolean; // espaço pessoal (Casa Pessoal); na tela, "Pessoal"
  dono_pessoa_id?: number | null;
  acerto_eixo: EixoAcerto;
  // País fiscal da casa (separado da moeda): decide as naturezas de dedutível
  pais?: PaisFiscal;
  // Moeda da casa: todo valor oficial dela é nesta moeda (P2). Sem o campo = BRL.
  moeda?: MoedaEstrangeira;
  created_at: string;
};

export type Pagador = { pessoa_id: number; percentual: number | null; nome?: string };

export type MembroCasa = {
  id: number;
  pessoa_id: number;
  nome: string;
  email: string;
  papel: 'admin' | 'membro';
  sem_login?: boolean; // pessoa que não usa o app (contrato 3.22.0)
};

export type CasaDashboard = {
  id: number;
  nome: string;
  usa_custeio: boolean;
  pessoal?: boolean; // espaço pessoal (Casa Pessoal); na tela, "Pessoal"
  receitas_total: number;
  gastos_total: number;
  saldo_casa: number;
  percentual_custeio: number;
  minha_parte: number;
  moeda?: MoedaEstrangeira; // sem o campo = BRL
  pais?: PaisFiscal;
};

export type Dashboard = {
  competencia: string;
  /** Soma só das casas em reais (nenhuma soma mistura moedas). */
  minha_parte_total: number;
  /** Minha parte por moeda, ex.: { BRL: 1200, USD: 300 }. */
  minha_parte_por_moeda?: Record<string, number>;
  casas: CasaDashboard[];
};

export type Pessoa = {
  id: number;
  nome: string;
  email: string | null;
  ativo: boolean;
  // vem em /pessoas/relacionadas: quem tem login pode gerenciar contas
  supabase_user_id?: string | null;
};

// 'dinheiro' é a carteira, criada só pelo back
export type TipoCartaoConta = 'credito' | 'debito' | 'aplicacao' | 'dinheiro';

export type CartaoContaInput = {
  nome: string;
  tipo: TipoCartaoConta;
  titular_id: number;
  // campos de um tipo enviados no outro → 400
  limite: number | null; // só credito
  dia_fechamento: number | null; // só credito
  dia_vencimento: number | null; // só credito
  conta_debito_id: number | null; // só credito; conta debito/aplicacao do MESMO titular
  saldo_base: number | null; // só debito/aplicacao; par com saldo_base_data
  saldo_base_data: string | null; // AAAA-MM-DD; par com saldo_base
  // moeda em que a conta opera (reais por padrão); só muda sem lançamentos
  moeda?: MoedaEstrangeira;
  // quem gerencia além do titular (importa extratos e edita a conta). Só o
  // titular envia; ausente = não muda a lista.
  gestores_ids?: number[];
};

// saque: banco → carteira; deposito: carteira → banco
export type TipoDeSaque = 'saque' | 'deposito';

export type SaqueOuDepositoInput = {
  conta_origem_id: number;
  conta_destino_id: number;
  valor: number;
  data: string;
};

export type SaqueOuDeposito = {
  id: number;
  tipo: TipoDeSaque;
  valor: number;
  data: string;
  conta_nome: string | null; // null: quem consulta não alcança a conta
  criada_por_nome: string | null;
  no_extrato: boolean;
  pode_desfazer: boolean;
};

/** Uma correção do valor na mão da carteira (GET /cartoes-contas/:id/ajustes-da-carteira). */
export type AjusteDaCarteira = {
  id: number;
  valor_anterior: number | null;
  valor_novo: number;
  esperado: number | null; // o que o Tenência esperava na mão naquela hora
  diferenca: number | null; // valor_novo - esperado: positivo sobrou, negativo faltou
  feito_por_nome: string | null;
  criado_em: string;
};

export type PapelNaConta = 'titular' | 'gestor';

export type CartaoConta = CartaoContaInput & {
  id: number;
  ativo: boolean;
  created_at: string;
  pode_editar: boolean; // titular ou quem gerencia
  papel: PapelNaConta | null; // null = só vê a conta por uma casa
  // na carteira, quem pode lançar pelo titular
  gestores: { pessoa_id: number; nome: string }[];
  // só na carteira: saldo-base mais o lançado até hoje; null sem saldo-base
  saldo_atual?: number | null;
};

export type CartaoCasaVisibilidadeInput = {
  casa_id: number;
  compartilhado: boolean;
  compartilha_saldo?: boolean; // consentimento independente; default false
};

export type CartaoCasaVisibilidade = CartaoCasaVisibilidadeInput & {
  id: number;
  cartao_id: number;
  compartilha_saldo: boolean;
  created_at: string;
};

export type Categoria = {
  id: number;
  nome: string;
  ativo: boolean;
  icone: string; // nome de ícone MaterialCommunityIcons
  cor: string; // hex, ex: "#FF7043"
  created_at: string;
};

export type FormaPagamento = {
  id: number;
  nome: string;
  exige_conta: boolean; // true → compra sem cartao_conta_id (após herança) é 400
  usa_carteira?: boolean; // true → sem conta, a despesa sai da carteira
  aceita_carteira?: boolean; // true → a carteira pode ser escolhida (Dinheiro e Boleto, pago na lotérica)
  ativo: boolean;
  icone: string; // nome de ícone — normalmente MaterialCommunityIcons; ver ICONES_MATERIAL_ICONS
  cor: string; // hex, ex: "#8D6E63"
  created_at: string;
};

// Eixo do acerto de contas: competência = valor cheio no mês da compra;
// caixa = por parcela na data_caixa (no crédito, acompanha a fatura).
export type EixoAcerto = 'competencia' | 'caixa';

export type CompraInput = {
  casa_id: number;
  pessoa_id: number;
  categoria_id: number;
  descricao: string | null;
  // em compra vinculada a despesa fixa, chave OMITIDA herda o
  // cartao_conta_padrao_id do contrato — null explícito = sem cartão/conta
  cartao_conta_id?: number | null;
  forma_pagamento_id: number | null;
  data: string;
  competencia: string;
  total_parcelas: number;
  valor_parcela: number;
  despesa_fixa_id?: number | null;
  competencia_referencia?: string | null; // MES-AA; exige despesa_fixa_id
  acerto_eixo?: EixoAcerto | null; // null/omitido segue o padrão da casa
  pagadores?: Pagador[] | null; // quem paga no acerto; omitido mantém, null = padrão da casa
  // P2b, contrato 3.15.0: compra em outra moeda (só à vista). O valor oficial
  // continua sendo valor_parcela, na moeda da casa. No PUT, omitido mantém e
  // null limpa.
  moeda_original?: MoedaEstrangeira | null;
  valor_original?: number | null;
  conversao?: EstadoConversao | null;
  conversao_fonte?: FonteConversao | null;
};

// ─── Outra moeda (P2b) ───────────────────────────────────────────────────
// Uma moeda aceita no sistema. É "estrangeira" em relação à casa: numa casa em
// dólar, o real também é moeda original de um lançamento (por isso BRL entra).
export type MoedaEstrangeira = 'USD' | 'EUR' | 'GBP' | 'JPY' | 'BRL';
export type MoedaDaCasa = MoedaEstrangeira;
export type EstadoConversao = 'estimada' | 'confirmada';
export type FonteConversao = 'ultima_confirmada' | 'ptax' | 'fatura' | 'extrato' | 'manual';
export type CotacaoSugerida = {
  cotacao: number | null; // quanto vale 1 unidade da moeda, na moeda da casa
  fonte: 'ultima_confirmada' | 'ptax' | null;
  data_referencia: string | null;
};

export type Parcela = {
  id: number;
  compra_id: number;
  numero_parcela: number;
  valor: number;
  fatura_id: number | null;
  data_propria: string | null;
  data_caixa: string;
  fatura_mes_referencia: string | null;
  fatura_data_vencimento: string | null;
  created_at: string;
};

// Visão de caixa da lista de despesas (GET /compras/caixa): uma parcela que
// sai do caixa no período, com os dados da compra de origem.
export type ParcelaCaixa = {
  parcela_id: number;
  compra_id: number;
  numero_parcela: number;
  total_parcelas: number;
  valor: number; // valor desta parcela
  data_caixa: string; // vencimento da fatura ou data própria
  fatura_id: number | null;
  casa_id: number;
  pessoa_id: number;
  categoria_id: number;
  descricao: string | null;
  cartao_conta_id: number | null;
  data: string; // data da compra
  competencia: string; // competência da compra
  despesa_fixa_id: number | null;
  competencia_referencia: string | null;
  pessoa_nome: string | null;
  categoria_nome: string | null;
  cartao_conta_nome: string | null;
  pode_editar: boolean;
  em_acerto?: boolean; // contrato 3.59.0
  acerto_em?: string | null;
  // P2b: compra em outra moeda (só à vista)
  moeda_original?: MoedaEstrangeira | null;
  valor_original?: number | null;
  conversao?: EstadoConversao | null;
  // estorno: a linha negativa aponta a original; a original soma o que voltou (positivo)
  estorno_de_id?: number | null;
  estorno_a_identificar?: boolean;
  estornado?: number;
  parcelas_canceladas?: number;
  valor_total?: number | null;
  grupo_id?: string | null;
  grupo_partes?: number | null;
  grupo_posicao?: number | null;
};

/** Um estorno de uma despesa; `valor` é o que voltou (positivo). */
export type EstornoDaCompra = {
  id: number;
  data: string;
  competencia: string;
  cartao_conta_id: number | null;
  cartao_conta_nome: string | null;
  valor: number;
};

/** "De qual compra?": despesa que comporta o valor que voltou numa linha do extrato. */
export type CompraParaEstorno = {
  id: number;
  data: string;
  descricao: string | null;
  casa_nome: string;
  categoria_nome: string | null;
  total_parcelas: number;
  valor: number;
  estornado: number;
  mesmo_valor: boolean;
  mesmo_meio: boolean;
  nome_parecido: boolean;
  /** Estornos desta despesa com o valor da linha e ainda sem linha do banco. */
  estornos_iguais: { id: number; data: string; cartao_conta_nome: string | null }[];
  /** false = não comporta outro estorno desse valor; só dá para ligar a um dos iguais. */
  cabe_outro: boolean;
};

export type ParteDoGrupo = {
  id: number;
  cartao_conta_id: number | null;
  cartao_conta_nome: string | null;
  forma_pagamento_id: number | null;
  total_parcelas: number;
  valor: number;
  parcelas: { numero: number; valor: number }[];
  em_acerto: boolean;
  pode_editar: boolean;
};

export type PreviaDeJuntar = {
  principal_id: number;
  grupo_id: string | null;
  despesas: { id: number; conta: string | null; descricao: string | null }[];
  mudancas: { compra_id: number; campo: string; rotulo: string; de: string; para: string }[];
};

export type CompraEmGrupo = {
  grupo_id: string;
  casa_id: number;
  pessoa_id: number;
  categoria_id: number;
  descricao: string | null;
  data: string;
  competencia: string;
  acerto_eixo: EixoAcerto | null;
  total: number;
  partes: ParteDoGrupo[];
};

export type CompraEmGrupoInput = {
  casa_id: number;
  pessoa_id: number;
  categoria_id: number;
  descricao: string | null;
  data: string;
  competencia: string;
  acerto_eixo?: EixoAcerto | null;
  pagadores?: Pagador[] | null;
  total: number;
  meios: { cartao_conta_id: number | null; forma_pagamento_id?: number | null; valor: number; total_parcelas: number; parcelas?: number[] }[];
};

export type Compra = CompraInput & {
  id: number;
  lancado_por_id: number | null;
  pessoa_nome: string | null;
  categoria_nome: string | null;
  cartao_conta_nome: string | null;
  pode_editar: boolean;
  // Dedutível do IR (C4): só leitura aqui; muda por PUT /compras/:id/fiscal
  fiscal_status?: StatusFiscal | null;
  natureza_fiscal_id?: number | null;
  beneficiario_id?: number | null;
  parcelas?: Parcela[]; // presente apenas nas respostas de POST/PUT
  // estorno: preenchido na despesa negativa; `estornado` é o que já voltou da original
  estorno_de_id?: number | null;
  estornado?: number;
  estornos?: EstornoDaCompra[]; // só em GET /compras/:id
  // o dinheiro voltou e ainda não se sabe de qual compra
  estorno_a_identificar?: boolean;
  parcelas_canceladas?: number; // a loja deixou de cobrar; saíram da despesa
  // compra paga por mais de um meio (contrato 3.44.0): a marca só vale com 2 ou mais partes ativas
  valor_total?: number | null; // soma das parcelas (as do conjunto podem ter valores diferentes)
  grupo_id?: string | null;
  grupo_partes?: number | null;
  grupo_posicao?: number | null;
  partes_do_grupo?: ParteDoGrupo[] | null; // só em GET /compras/:id
  em_acerto?: boolean; // já entrou num acerto confirmado (lista e caixa desde o contrato 3.59.0)
  acerto_em?: string | null; // quando foi confirmado o acerto mais recente em que entrou
  lancado_por_nome?: string | null;
  created_at: string;
};

export type TipoValorDespesaFixa = 'fixo' | 'variavel_estimado';
export type PeriodicidadeDespesaFixa = 'mensal' | 'anual';
export type StatusDespesaFixa = 'pago' | 'em_dia' | 'vencendo_hoje' | 'em_atraso' | 'justificado';

export type DespesaFixaInput = {
  // exatamente um entre pessoa_id e casa_id; imutável após a criação
  casa_id: number | null;
  pessoa_id: number | null;
  categoria_id: number;
  descricao: string;
  tipo_valor: TipoValorDespesaFixa;
  valor_referencia: number;
  periodicidade: PeriodicidadeDespesaFixa;
  dia_esperado: number;
  vigente_desde: string;
  vigente_ate: string | null;
  cartao_conta_padrao_id: number | null; // meio de pagamento default (qualquer tipo)
  despesa_fixa_anterior_id?: number | null; // imutável; ignorado no PUT
  // P2b: contrato em outra moeda; valor_referencia (em reais) vira estimativa
  moeda_original?: MoedaEstrangeira | null;
  valor_original_referencia?: number | null;
};

export type DespesaFixa = DespesaFixaInput & {
  id: number;
  lancado_por_id: number | null;
  categoria_nome?: string; // presente apenas em GET (lista e por id)
  created_at: string;
};

export type DespesaFixaStatusItem = {
  despesa_fixa_id: number;
  descricao: string;
  casa_id: number | null;
  pessoa_id: number | null;
  categoria_id: number;
  categoria_nome: string;
  tipo_valor: TipoValorDespesaFixa;
  valor_referencia: number;
  // P2b: contrato em outra moeda (o pagamento herda)
  moeda_original?: MoedaEstrangeira | null;
  valor_original_referencia?: number | null;
  periodicidade: PeriodicidadeDespesaFixa;
  competencia: string;
  data_esperada: string;
  status: StatusDespesaFixa;
  // Só quando "pago" (contrato 3.11.0): o que foi lançado para a ocorrência.
  realizado_em?: string | null;
  valor_realizado?: number | null;
  lancamentos?: number;
};

export type DespesaFixaExcecaoInput = {
  competencia_referencia: string; // MMM-AA em pt-BR, ex. ABR-26
  valor_ocorrido?: number | null; // null = isenção/carência
  motivo?: string | null; // máx. 255 chars
};

export type DespesaFixaExcecao = DespesaFixaExcecaoInput & {
  id: number;
  despesa_fixa_id: number;
  valor_esperado_original: number | null; // snapshot do servidor
  lancado_por_id: number | null;
  created_at: string;
};

export type TipoConfiabilidadeReceitaFixa = 'fixa' | 'variavel';
export type StatusReceitaFixa = 'recebido' | 'aguardando' | 'atrasado' | 'justificado';

export type ReceitaFixaInput = {
  // exatamente um entre pessoa_id e casa_id; imutável após a criação
  casa_id: number | null;
  pessoa_id: number | null;
  origem_id: number;
  descricao: string;
  tipo_confiabilidade: TipoConfiabilidadeReceitaFixa;
  valor_esperado: number | null; // null = variável sem estimativa
  periodicidade: PeriodicidadeDespesaFixa;
  dia_esperado_recebimento: number;
  vigente_desde: string;
  vigente_ate: string | null;
  conta_destino_id: number | null; // conta destino default (debito/aplicacao)
  receita_fixa_anterior_id?: number | null; // imutável; ignorado no PUT
  // P2b-2: contrato em outra moeda; valor_esperado (em reais) segue opcional
  moeda_original?: MoedaEstrangeira | null;
  valor_original_esperado?: number | null;
};

export type ReceitaFixa = ReceitaFixaInput & {
  id: number;
  lancado_por_id: number | null;
  origem_nome?: string; // presente apenas em GET (lista e por id)
  created_at: string;
};

export type ReceitaFixaStatusItem = {
  receita_fixa_id: number;
  descricao: string;
  casa_id: number | null;
  pessoa_id: number | null;
  origem_id: number;
  origem_nome: string;
  tipo_confiabilidade: TipoConfiabilidadeReceitaFixa;
  valor_esperado: number | null;
  // P2b-2: contrato em outra moeda (o recebimento herda)
  moeda_original?: MoedaEstrangeira | null;
  valor_original_esperado?: number | null;
  periodicidade: PeriodicidadeDespesaFixa;
  competencia: string;
  data_esperada: string;
  status: StatusReceitaFixa;
  // Só quando "recebido" (contrato 3.11.0): o que foi lançado para a ocorrência.
  realizado_em?: string | null;
  valor_realizado?: number | null;
  lancamentos?: number;
};

export type ReceitaFixaExcecaoInput = {
  competencia_referencia: string; // MMM-AA em pt-BR, ex. ABR-26
  valor_ocorrido?: number | null; // null = isenção/carência
  motivo?: string | null; // máx. 255 chars
};

export type ReceitaFixaExcecao = ReceitaFixaExcecaoInput & {
  id: number;
  receita_fixa_id: number;
  valor_esperado_original: number | null; // snapshot do servidor
  lancado_por_id: number | null;
  created_at: string;
};

export type MetaInput = {
  objetivo: string;
  valor_atual: number;
  meta: number | null;
  falta: number | null;
  // exatamente um entre pessoa_id e casa_id; imutável após a criação
  pessoa_id: number | null;
  casa_id: number | null;
};

export type Meta = MetaInput & {
  id: number;
  created_at: string;
};

export type FaturaInput = {
  data_abertura: string | null;
  data_fechamento: string;
  data_vencimento: string;
};

export type Fatura = FaturaInput & {
  id: number;
  cartao_conta_id: number;
  mes_referencia: string;
  parcelas?: Parcela[]; // presente apenas em GET /faturas/{id}
  pagamento?: ResumoPagamentoFatura | null; // GET /faturas/{id}, back 3.62.0+
  created_at: string;
};

// ─── Pagamento de fatura ligado à fatura que pagou (back 3.62.0) ───────────
export type SituacaoDaFatura = 'aberta' | 'paga_em_parte' | 'paga' | 'parcelada' | 'paga_a_mais';

export type FaturaResumida = { fatura_id: number; cartao_nome: string; mes_referencia: string; data_vencimento: string };

export type FaturaCandidata = FaturaResumida & {
  cartao_conta_id: number;
  total: number;
  falta: number; // sem contar a própria linha
  situacao: SituacaoDaFatura;
  pelo_nome: boolean; // o nome do cartão aparece na descrição da linha
  valor_igual: boolean; // o valor da linha é exatamente o que falta
};

export type ResumoPagamentoFatura = {
  fatura_id: number;
  total: number;
  pago: number;
  entrada: number;
  financiado: number;
  falta: number;
  sobra: number;
  situacao: SituacaoDaFatura;
  pagamentos: { movimento_id: number; data: string; conta_id: number; conta_nome: string; valor: number; tipo: 'pagamento' | 'entrada' }[];
};

/** A outra ponta do mesmo pagamento: crédito no cartão ↔ saída na conta (back 3.62.0). */
export type ParDeFatura = {
  movimento_id: number;
  conta_id: number;
  conta_nome: string;
  no_cartao: boolean;
  data: string;
  valor: number; // com sinal, como na outra linha
  descricao: string;
  ja_marcada: boolean;
  fatura_paga_id: number | null;
  dias_de_diferenca: number;
  unico: boolean;
};

/** A outra ponta já ligada, na decisão. */
export type OutraPontaDoPagamento = { movimento_id: number; conta_nome: string; no_cartao: boolean; data: string; valor: number };

export type PagamentoParaLigar = {
  movimento_id: number;
  data: string;
  valor: number; // positivo
  descricao: string;
  conta_id: number;
  conta_nome: string;
  pelo_nome: boolean;
  valor_igual: boolean;
};

export type TipoEventoProjecao =
  | 'receita'
  | 'receita_esperada'
  | 'parcela_debito'
  | 'fatura'
  | 'despesa_esperada'
  | 'pagamento_acerto'
  | 'transferencia'
  | 'repasse'
  | 'parcela_divida'
  | 'quitacao_divida';

export type EventoProjecao = {
  data: string;
  tipo: TipoEventoProjecao;
  descricao: string;
  valor: number; // com sinal: entradas +, saídas −
  valor_indefinido?: boolean; // receita variável sem estimativa; soma como 0
};

export type ContaProjetada = {
  conta: {
    id: number;
    nome: string;
    tipo: 'debito' | 'aplicacao' | 'dinheiro'; // dinheiro: a própria carteira (app com a capacidade carteira)
    titular_id: number;
    titular_nome: string;
  };
  saldo_base: number | null;
  saldo_base_data: string | null;
  sem_saldo_base: boolean;
  fluxo_liquido: number;
  saldo_projetado: number | null; // null quando sem_saldo_base
  eventos: EventoProjecao[]; // ordenados por data
};

export type TipoAvisoProjecao =
  | 'cartao_sem_conta_debito'
  | 'despesas_fixas_sem_meio_padrao'
  | 'receitas_fixas_sem_conta_destino';

export type AvisoProjecao = {
  tipo: TipoAvisoProjecao;
  mensagem: string;
  quantidade: number;
};

export type SaldoProjetado = {
  hoje: string;
  ate: string;
  contas: ContaProjetada[];
  avisos: AvisoProjecao[];
};

// ---- Acerto de contas (GET /casas/:casaId/acerto) ----

export type SaldoAcertoPessoa = {
  pessoa_id: number;
  nome: string;
  devido: number;
  desembolsado: number;
  pagamentos_enviados: number;
  pagamentos_recebidos: number;
  saldo: number; // positivo = a receber; a soma entre as pessoas fecha em zero
};

export type AcertoMesPessoa = {
  pessoa_id: number;
  nome: string;
  devido: number;
  desembolsado: number;
  acerto: number; // desembolsado - devido no mês
};

export type AcertoMes = {
  mes: string; // competência MMM-AA (no eixo caixa, o mês da data_caixa)
  por_pessoa: AcertoMesPessoa[];
};

export type PagamentoAcertoInput = {
  de_pessoa_id: number;
  para_pessoa_id: number;
  valor: number;
  data: string; // AAAA-MM-DD
  observacao?: string | null;
};

export type PagamentoAcerto = {
  id: number;
  de_pessoa_id: number;
  de_pessoa_nome: string;
  para_pessoa_id: number;
  para_pessoa_nome: string;
  valor: number;
  data: string;
  observacao: string | null;
  lancado_por_id: number | null;
  tipo?: 'pagamento' | 'estorno'; // estorno: aviso de despesa cancelada, não é dinheiro pago
};

export type TipoAvisoAcerto =
  | 'meses_sem_combinado'
  | 'compras_sem_meio'
  | 'rateio_nao_soma_100'
  | 'combinado_nao_soma_100';

// Por que a despesa aparece no aviso. Os três primeiros a deixam FORA DA CONTA (não entra no
// snapshot da confirmação e segue editável); rateio_nao_soma_100 só normaliza os percentuais.
export type MotivoDespesaDoAviso = 'sem_conta' | 'mes_sem_combinado' | 'divisao_invalida' | 'rateio_nao_soma_100';

export type DespesaDoAviso = {
  compra_id: number;
  data: string;
  descricao: string;
  valor: number;
  motivo: MotivoDespesaDoAviso;
};

export type AvisoAcerto = {
  tipo: TipoAvisoAcerto;
  mensagem: string;
  quantidade: number;
  despesas?: DespesaDoAviso[]; // ausente em back antigo e em combinado_nao_soma_100
};

export type AcertoContas = {
  casa_id: number;
  acerto_eixo: EixoAcerto;
  saldos: SaldoAcertoPessoa[];
  meses: AcertoMes[]; // mais recente primeiro
  pagamentos: PagamentoAcerto[];
  despesas_canceladas?: DespesaCanceladaNoAcerto[]; // ausente em back antigo
  avisos: AvisoAcerto[];
};

export type DespesaCanceladaNoAcerto = {
  compra_id: number;
  descricao: string;
  data: string;
  valor: number;
};

export type AcertoRelatorioResumo = {
  id: number;
  casa_id: number;
  confirmado_em: string;
  moeda: string;
  precisao_moeda: number;
  nome_casa: string;
  total: number;
  nome_arquivo_base: string;
  /** Na lista, a partir do contrato 3.33.0: o que entrou neste acerto. */
  total_periodo?: number;
  anterior_em?: string | null;
};

/** O que é de um acerto, em relação aos anteriores da casa. */
export type AcertoPeriodo = {
  anterior: { id: number; confirmado_em: string } | null;
  total: number;
  participantes: Array<{
    pessoa_id: number; nome: string; saldo_anterior: number;
    desembolsado: number; devido: number; pagamentos: number; saldo: number;
  }>;
  despesas: AcertoRelatorioDespesa[];
  mudancas: Array<{ descricao: string; data: string; nome_pessoa: string; valor_anterior: number; valor: number | null }>;
  pagamentos: AcertoRelatorioTransferencia[];
  pagamentos_excluidos: AcertoRelatorioTransferencia[];
  meses: AcertoRelatorioMes[];
};

export type AcertoRelatorioParticipante = {
  pessoa_id: number;
  nome: string;
  devido: number;
  desembolsado: number;
  pagamentos_enviados: number;
  pagamentos_recebidos: number;
  saldo: number;
};

export type AcertoRelatorioMes = {
  mes: string;
  pessoa_id: number;
  nome: string;
  devido: number;
  desembolsado: number;
  acerto: number;
};

export type AcertoRelatorioDespesa = {
  descricao: string;
  data: string;
  competencia: string;
  valor: number;
  pessoa_id: number;
  nome_pessoa: string;
  categoria_nome: string | null;
  modo_acerto: EixoAcerto;
  // quem pagou (titular do cartão ou da conta na confirmação) e a parte de cada pessoa;
  // ausentes ou vazios nos acertos confirmados antes de 09/12/2026 e em back antigo
  pagou_pessoa_id?: number | null;
  pagou_nome?: string | null;
  partes?: ParteDaDespesaNoAcerto[];
};

export type ParteDaDespesaNoAcerto = { pessoa_id: number; nome: string; percentual: number; valor: number };

export type AcertoRelatorioTransferencia = {
  de_pessoa_id: number;
  de_nome: string;
  para_pessoa_id: number;
  para_nome: string;
  valor: number;
  data: string;
  observacao: string | null;
  tipo: 'pagamento' | 'estorno';
};

export type AcertoRelatorioEvento = {
  tipo: 'confirmado' | 'pdf_gerado' | 'csv_gerado' | 'pdf_erro' | 'csv_erro' | 'compartilhado';
  pessoa_id: number;
  created_at: string;
  metadados: Record<string, unknown> | null;
};

export type AcertoRelatorio = AcertoRelatorioResumo & {
  periodo?: AcertoPeriodo;
  participantes: AcertoRelatorioParticipante[];
  meses: AcertoRelatorioMes[];
  despesas: AcertoRelatorioDespesa[];
  transferencias: AcertoRelatorioTransferencia[];
  eventos: AcertoRelatorioEvento[];
};

// ---- Relatório de gastos (GET /relatorios/gastos) ----

// A matriz mês × categoria × pessoa de UMA casa — o app deriva as visões
// (por categoria, por pessoa, drill-down, evolução) client-side.
// "Pessoa" é o responsável pelo gasto (compras.pessoa_id), não quem pagou.
export type LinhaRelatorioGastos = {
  mes: string; // competência MMM-AA (no eixo caixa, o mês da data_caixa)
  categoria_id: number;
  categoria_nome: string;
  categoria_icone: string; // MaterialCommunityIcons
  categoria_cor: string; // hex
  pessoa_id: number;
  pessoa_nome: string;
  total: number;
};

export type RelatorioGastos = {
  casa_id: number;
  de: string;
  ate: string;
  eixo: EixoAcerto; // mesmos valores do eixo do acerto: competencia | caixa
  linhas: LinhaRelatorioGastos[]; // ordenadas por mês → categoria → pessoa
};

export type PercentualCusteio = {
  id: number;
  casa_id: number;
  pessoa_id: number;
  competencia: string; // MMM-AA
  percentual: number; // NUMERIC do Postgres pode chegar como string — coagir
};

// ─── Importação de extrato (P4a) ─────────────────────────────────────────
// Contrato 3.14.0: openapi/resources/importacoes-extrato.yml (backend).
// Fatura de cartão (P4b): parcela na linha, vínculo por compra + parcela,
// conferência do total.

export type FormatoExtrato = 'ofx' | 'itau_txt' | 'btg_xls' | 'nubank_csv' | 'itau_fatura' | 'btg_fatura' | 'mercadopago_pdf' | 'mp_conta_pdf' | 'itau_pdf' | 'itau_fatura_pdf' | 'nubank_cartao_csv' | 'nubank_cartao_pdf';

export type ImportacaoExtrato = {
  id: number;
  cartao_conta_id: number;
  formato: FormatoExtrato;
  nome_arquivo: string | null;
  periodo_inicio: string | null;
  periodo_fim: string | null;
  total_lidas: number;
  total_novas: number;
  total_ja_vistas: number;
  total_ja_resolvidas: number;
  total_saldos: number;
  total_ilegiveis: number;
  linhas_ilegiveis?: { posicao: number; motivo: string }[];
  created_at: string;
  fatura_vencimento?: string | null;
  fatura_total?: number | null;
};

export type ImportacaoExtratoListada = ImportacaoExtrato & { conta_nome: string; conta_tipo?: TipoCartaoConta; pendentes: number };

export type ResumoImportacaoExtrato = { importacao: ImportacaoExtrato; avisos: string[] };

// Contrato 3.60.0: excluir uma importação feita na conta errada.
export type LancamentoDaImportacao = {
  tipo: 'compra' | 'receita';
  id: number;
  descricao: string | null;
  data: string;
  valor: number;
  casa_nome: string;
  conta_id: number | null;
  conta_nome: string | null;
  /** Está na conta da importação: provavelmente nasceu dela. */
  na_conta_da_importacao: boolean;
  /** Despesa já num acerto confirmado: excluir vira estorno. */
  em_acerto: boolean;
  /** Também explica uma linha que fica. */
  ligada_a_outras_linhas: boolean;
  pode_excluir: boolean;
  motivo: string | null;
  /** Vem marcada para excluir junto. */
  sugerida: boolean;
};

export type PreviaExclusaoImportacao = {
  importacao: { id: number; cartao_conta_id: number; conta_nome: string; conta_tipo: TipoCartaoConta; formato: string; periodo_inicio: string | null; periodo_fim: string | null; fatura_vencimento: string | null };
  linhas_que_saem: number;
  linhas_que_ficam: number;
  transferencias: number;
  pagamentos_de_acerto: number;
  dividas: number;
  lancamentos: LancamentoDaImportacao[];
};

export type ExclusaoImportacao = {
  linhas_excluidas: number;
  linhas_mantidas: number;
  transferencias_desfeitas: number;
  compras_excluidas: number;
  compras_estornadas: number;
  receitas_excluidas: number;
};

export type MotivoSemLancamento = 'fatura' | 'transferencia' | 'estorno' | 'outro' | 'divida';

export type DecisaoMovimento =
  | {
      tipo: 'compra';
      compra_id: number;
      parcela?: number | null; // fatura: a parcela da compra que a linha representa
      decidido_em: string;
      registro: { descricao: string | null; data: string; valor: number | null; categoria_nome: string | null; total_parcelas?: number | null; estorno_de_id?: number | null; estorno_a_identificar?: boolean };
    }
  | ({ tipo: 'compras'; decidido_em: string } & ResumoDosVinculos)
  | { tipo: 'receita'; receita_id: number; decidido_em: string; registro: { descricao: string | null; data: string | null; valor: number | null; origem_nome: string | null } }
  | { tipo: 'sem_lancamento'; motivo: MotivoSemLancamento; nota: string | null; decidido_em: string; divida_id?: number | null; divida_descricao?: string | null; divida_parcela?: number | null; divida_antecipacao?: number | null; fatura_paga?: FaturaResumida | null; par_fatura?: OutraPontaDoPagamento | null }
  | { tipo: 'acerto'; pagamento_id: number; decidido_em: string; registro: { casa_nome: string; de_nome: string; para_nome: string; valor: number; data: string } }
  | {
      tipo: 'transferencia';
      transferencia_id: number;
      decidido_em: string;
      registro: {
        sentido: 'para' | 'de';
        outra_conta_nome: string | null;
        outra_conta_tipo: TipoCartaoConta;
        outra_titular_nome: string;
        repasse: boolean; // titulares diferentes
        falta_outro_lado: boolean;
        valor_outra_linha?: number | null; // com sinal; nulo se só esta linha está ligada
        // repasse registrado escolhendo só a pessoa (ausentes em back antigo)
        pendente_de_confirmacao?: boolean;
        contestado?: boolean;
        contestacao?: string | null;
        quita_casa_nome?: string | null;
      };
    };

// P6: várias despesas para uma linha de saída (capability conciliacao-multipla)
export type VinculoDaLinha = {
  compra_id: number;
  parcela: number | null;
  registro: { descricao: string | null; data: string; valor: number | null; categoria_nome: string | null; casa_nome: string; total_parcelas: number | null; estorno_de_id?: number | null; estorno_a_identificar?: boolean };
};

export type ResumoDosVinculos = {
  vinculos: VinculoDaLinha[];
  total_ligado: number; // valor absoluto
  diferenca: number; // valor da linha - total_ligado; negativa: passa do extrato
  avisos?: string[];
};

// P6 entrega 3: despesas sem vínculo que, juntas, somam o que falta na linha
export type CombinacaoPorSoma = {
  total: number;
  despesas: { id: number; parcela: number | null; descricao: string | null; data: string; valor: number; casa_nome: string; categoria_nome: string | null; total_parcelas: number }[];
};

export type DespesaParaVincular = {
  id: number;
  data: string;
  descricao: string | null;
  casa_nome: string;
  categoria_nome: string | null;
  valor: number;
  total_parcelas: number;
  parcelas_livres: number[];
  parcela_sugerida: number | null;
  dias_de_diferenca: number;
  valor_igual_a_diferenca: boolean;
  /** Já entrou num acerto confirmado: corrigir o valor é substituir (contrato 3.43.0). */
  acertada?: boolean;
  moeda_original?: MoedaEstrangeira;
  valor_original?: number;
  conversao?: EstadoConversao;
};

export type CasaParaQuitar = { id: number; nome: string };

export type ContaDeTransferencia = {
  id: number;
  nome: string;
  tipo: TipoCartaoConta;
  titular_nome: string;
  repasse: boolean;
  casas_para_quitar?: CasaParaQuitar[];
};

// repasse escolhendo só a pessoa, sem acesso à conta dela
export type PessoaParaRepasse = { id: number; nome: string; casas_para_quitar: CasaParaQuitar[] };

export type Repasse = {
  id: number;
  valor: number;
  data: string;
  de_id: number;
  de_nome: string;
  para_id: number;
  para_nome: string;
  esperando_nome: string;
  esperando_envia: boolean; // quem responde é quem enviou
  criada_por_nome: string | null;
  quita_casa_nome: string | null;
  contestado: boolean;
  contestacao: string | null;
  posso_desfazer: boolean;
};

export type RepasseParaResponder = Repasse & { contas: { id: number; nome: string }[] };

export type ListaDeRepasses = { para_responder: RepasseParaResponder[]; aguardando: Repasse[] };

// registrada pelo outro lado, esperando a linha desta conta
export type TransferenciaRegistrada = {
  id: number;
  outra_conta_nome: string | null;
  outra_titular_nome: string;
  repasse: boolean;
  valor: number;
  data: string;
  dias_de_diferenca: number;
};

// linha de outro extrato que forma um par com esta
export type ParDeTransferencia = {
  movimento_id: number;
  conta_id: number;
  conta_nome: string;
  titular_nome: string;
  repasse: boolean;
  data: string;
  valor: number; // com sinal, como no outro extrato
  titulo: string;
  dias_de_diferenca: number;
  unico: boolean; // cada uma das duas linhas só tem a outra como par
};

// o que dá para ligar à mão: qualquer valor, até 15 dias
export type OpcoesDeTransferencia = {
  valor: number;
  linhas: Omit<ParDeTransferencia, 'unico'>[];
  transferencias: TransferenciaRegistrada[];
};

export type EventoDaTransferencia = {
  tipo: 'criada' | 'linha_ligada' | 'linha_solta' | 'confirmada' | 'contestada' | 'desfeita';
  pessoa_nome: string | null;
  conta_nome: string | null; // nulo sem acesso à conta
  em: string;
};

export type PagamentoDeAcertoCandidato = {
  id: number;
  casa_id: number;
  casa_nome: string;
  de_nome: string;
  para_nome: string;
  valor: number;
  data: string;
  dias_de_diferenca: number;
};

export type CasaParaAcerto = { casa_id: number; casa_nome: string; pessoas: { id: number; nome: string }[] };

export type PreenchimentoDespesa = {
  casa_id?: number | null;
  categoria_id?: number | null;
  pessoa_id?: number | null;
  forma_pagamento_id?: number | null;
  descricao?: string | null;
};

export type PreenchimentoReceita = {
  casa_id?: number | null;
  origem_id?: number | null;
  pessoa_id?: number | null;
  observacao?: string | null;
};

export type SugestaoMovimento =
  | { origem: 'memoria' | 'juros'; decisao: 'compra'; preenchimento: PreenchimentoDespesa }
  | { origem: 'memoria'; decisao: 'receita'; preenchimento: PreenchimentoReceita }
  | { origem: 'memoria' | 'fatura' | 'transferencia' | 'estorno' | 'candidato'; decisao: 'sem_lancamento'; motivo: MotivoSemLancamento; nota: string | null; fatura_id?: number; fatura?: FaturaResumida; par_movimento_id?: number }
  | { origem: 'candidato'; decisao: 'vinculo'; tipo: 'compra' | 'receita'; id: number; parcela?: number | null }
  | { origem: 'candidato'; decisao: 'acerto'; pagamento_id: number }
  | { origem: 'candidato'; decisao: 'transferencia'; transferencia_id: number }
  | { origem: 'candidato'; decisao: 'transferencia'; par_movimento_id: number }
  | { origem: 'memoria' | 'transferencia'; decisao: 'transferencia'; conta_id: number | null };

export type CandidatoMovimento = {
  tipo: 'compra' | 'receita';
  id: number;
  data: string;
  valor: number;
  descricao: string | null;
  casa_nome: string;
  categoria_nome: string | null;
  dias_de_diferenca: number;
  parcela?: number; // fatura: a parcela da compra parcelada
  total_parcelas?: number;
  // compra em outra moeda, casada pela moeda e pelo valor original (P2b)
  moeda_original?: MoedaEstrangeira;
  valor_original?: number;
  conversao?: EstadoConversao;
};

export type MovimentoRevisao = {
  id: number;
  data_lancamento: string;
  hora_lancamento: string | null;
  data_original: string | null;
  valor: number; // com sinal: negativo = saída
  descricao: string;
  acao: string | null;
  contraparte: string | null;
  tipo_banco: string | null;
  parcela_numero?: number | null; // fatura: "Parcela 5 de 12"
  parcela_total?: number | null;
  // valor em outra moeda que o banco informa (fatura do Itaú: "USD 7,99 (...)")
  moeda_original?: string | null;
  valor_original?: number | null;
  status: 'pendente' | 'resolvido';
  decisao: DecisaoMovimento | null;
  sugestoes: SugestaoMovimento[];
  candidatos: CandidatoMovimento[];
  pagamentos_de_acerto?: PagamentoDeAcertoCandidato[]; // ausente em back antigo
  transferencias_registradas?: TransferenciaRegistrada[];
  pares_de_transferencia?: ParDeTransferencia[]; // ausente em back antigo
  faturas_candidatas?: FaturaCandidata[]; // saída que paga (ou parece pagar) fatura; back 3.62.0+
  pares_de_fatura?: ParDeFatura[]; // a outra ponta possível do pagamento de fatura; back 3.62.0+
};

export type FiltroRevisao = 'todos' | 'pendentes' | 'resolvidos';

export type ConferenciaFatura = {
  vencimento: string;
  total_banco: number | null;
  fatura_id: number | null;
  mes_referencia: string | null;
  total_tenencia: number;
  diferenca: number | null;
};

export type RevisaoImportacao = {
  importacao: ImportacaoExtrato & { conta_nome: string; conta_tipo?: TipoCartaoConta; titular_id?: number };
  contagem: { todos: number; pendentes: number; resolvidos: number };
  movimentos: MovimentoRevisao[];
  conferencia?: ConferenciaFatura | null;
  casas_para_acerto?: CasaParaAcerto[];
  contas_para_transferencia?: ContaDeTransferencia[];
  pessoas_para_repasse?: PessoaParaRepasse[];
};

export type DecisaoMovimentoInput =
  | { compra_id: number; parcela?: number | null }
  | { receita_id: number }
  | { estorno_de: number }
  | { estorno_a_identificar: { casa_id: number; categoria_id: number } }
  | { acerto_pagamento_id: number }
  | { acerto_novo: { casa_id: number; pessoa_id: number } }
  | { transferencia_id: number }
  | { transferencia_nova: { conta_id: number; quita_casa_id?: number } }
  | { repasse_pessoa: { pessoa_id: number; quita_casa_id?: number } }
  | { transferencia_par: { movimento_id: number } }
  | { transferencia_manual: { movimento_id: number } | { transferencia_id: number } }
  // fatura_id, só com motivo fatura: a fatura que a saída pagou (null: sem fatura; ausente: mantém a ligada)
  // par_movimento_id, só com motivo fatura: a outra ponta (null solta; ausente: mantém)
  | { motivo: Exclude<MotivoSemLancamento, 'divida'>; nota?: string | null; fatura_id?: number | null; par_movimento_id?: number | null }
  // crédito de uma dívida: o dinheiro do empréstimo que entrou na conta (não é receita)
  | { motivo: 'divida'; divida_id: number; parcela?: number | null; antecipacao_id?: number | null; entrada?: boolean; nota?: string | null };

// ─── Comprovantes (P3, C1) ────────────────────────────────────────────────
// A nota (foto ou PDF) guardada junto da despesa. Os campos de valor, data,
// estabelecimento e emitente são sugestão (o que a nota diz), separados da
// despesa. "Excluir" desativa: o arquivo original fica guardado.

export type ComprovanteSugestao = {
  valor?: number | null;
  moeda?: 'BRL' | MoedaEstrangeira | null;
  data_documento?: string | null; // AAAA-MM-DD
  estabelecimento?: string | null;
  documento_emitente?: string | null; // CPF (11) ou CNPJ (14), só dígitos
  observacao?: string | null;
  // NFC-e lida do QR code (fase 3): chave de acesso (44 dígitos) e link de consulta do portal da Fazenda
  chave_acesso?: string | null;
  url_consulta?: string | null;
};

export type Comprovante = ComprovanteSugestao & {
  id: number;
  casa_id: number;
  enviado_por_id: number | null;
  compra_id: number | null; // null = caixa de entrada
  /** Só em GET /comprovantes?compra_id=: o arquivo é de outra parte da mesma compra paga por mais de um meio. */
  de_outra_parte?: boolean;
  /** Só na lista dos ligados a despesas. */
  despesa_descricao?: string | null;
  despesa_data?: string | null; // AAAA-MM-DD
  nome_original: string | null;
  tipo_conteudo: string;
  tamanho_bytes: number;
  sha256: string;
  ativo: boolean;
  created_at: string;
  /** Quando a leitura automática rodou (uma por nota), e se o que ela preencheu ainda não foi conferido. */
  lido_em?: string | null;
  leitura_a_conferir?: boolean;
  /** Palavras livres para separar as notas (ex.: Dedutível, Médico); até 5. */
  etiquetas?: string[];
  /** privado = só quem enviou vê o arquivo e os dados; casa = todos os membros. */
  visibilidade: 'privado' | 'casa';
  /** Privado de outra pessoa: só vem que existe (sem arquivo nem dados). */
  privado_de_outro: boolean;
  sou_dono: boolean;
  pode_editar: boolean;
  /** Apagar para sempre é só de quem enviou (contrato 3.34.0). */
  pode_apagar?: boolean;
  /** Só em "Meus comprovantes": a casa e se a pessoa ainda está nela. */
  casa_nome?: string;
  sou_membro?: boolean;
};

export type ComprovanteEnviado = {
  comprovante: Comprovante;
  avisos: string[]; // ex.: arquivo já enviado antes para a casa
  repetido_de: number[];
};

// C2: despesas que combinam com a nota. Nada é ligado pelo servidor.
export type DespesaCandidataDaNota = {
  id: number;
  data: string;
  descricao: string | null;
  categoria_nome: string | null;
  valor: number; // total em reais
  moeda_original: MoedaEstrangeira | null;
  valor_original: number | null;
  total_parcelas: number;
  ja_tem_comprovante: boolean;
  dias_de_diferenca: number | null;
  mesmo_estabelecimento: boolean;
};

/** O que a nota diz para abrir uma despesa nova. Em reais: valor_parcela; em outra moeda: moeda e valor original. */
export type PreenchimentoDaNota = {
  data: string | null;
  descricao: string | null;
  valor_parcela?: number;
  moeda_original?: MoedaEstrangeira;
  valor_original?: number;
};

export type SugestoesDoComprovante = {
  candidatas: DespesaCandidataDaNota[];
  preenchimento: PreenchimentoDaNota | null;
  motivo_sem_sugestao: 'sem_valor' | null;
};

// ─── Despesas dedutíveis (P3, C4) ─────────────────────────────────────────
// Agnóstico por país: a natureza fiscal é um catálogo por país, a casa tem
// país, e a categoria só SUGERE a natureza. A decisão final fica na despesa.

// ZZ = várias / automático (casa com notas de países diferentes; sem catálogo fiscal)
export type PaisFiscal = 'BR' | 'US' | 'JP' | 'ZZ';
export type StatusFiscal = 'dedutivel' | 'nao_dedutivel';

export type NaturezaFiscal = {
  id: number;
  codigo: string;
  nome: string;
  categoria_ids: number[]; // categorias que sugerem esta natureza
};

export type NaturezasDaCasa = { pais: PaisFiscal; naturezas: NaturezaFiscal[] }; // vazio = país sem catálogo

export type DecisaoFiscal = {
  id: number;
  fiscal_status: StatusFiscal | null; // null = sem revisão
  natureza_fiscal_id: number | null;
  beneficiario_id: number | null;
};

export type SituacaoRevisao = 'pendentes' | 'dedutiveis' | 'nao_dedutiveis' | 'todas';

export type ItemRevisaoFiscal = {
  id: number;
  data: string;
  descricao: string | null;
  categoria_nome: string | null;
  pessoa_id: number; // quem gastou (pagou)
  pessoa_nome: string;
  valor: number | null; // total em reais
  moeda_original: MoedaEstrangeira | null;
  valor_original: number | null;
  conversao: EstadoConversao | null;
  fiscal_status: StatusFiscal | null;
  natureza_fiscal_id: number | null;
  natureza_sugerida_id: number | null;
  beneficiario_id: number | null;
  beneficiario_nome: string | null;
  comprovantes: number;
  comprovantes_com_emitente: number;
};

export type RevisaoFiscal = {
  pais: PaisFiscal;
  ano: number;
  resumo: { pendentes: number; dedutiveis: number; nao_dedutiveis: number };
  itens: ItemRevisaoFiscal[];
};

// Conferência com o saldo do banco (contrato 3.25.0). `total` de cada grupo é
// quanto ele pesa na diferença (banco − Tenência).
export type ItemConferencia = {
  tipo: 'linha' | 'compra' | 'receita' | 'fatura' | 'acerto' | 'transferencia';
  id: number;
  data: string;
  valor: number;
  descricao: string;
  situacao?: string;
};

export type GrupoConferencia = { total: number; itens: ItemConferencia[] };

export type ConferenciaSaldo = {
  conta: { id: number; nome: string; saldo_base: number | null; saldo_base_data: string | null };
  data: string;
  saldo_banco: number;
  situacao: 'ok' | 'sem_saldo_base' | 'antes_do_saldo_base';
  saldo_tenencia: number | null;
  diferenca: number | null;
  linhas_sem_efeito: GrupoConferencia;
  faturas: { total: number; pagas: ItemConferencia[]; contadas: ItemConferencia[] };
  lancamentos_sem_linha: GrupoConferencia;
  datas_ou_valores: GrupoConferencia;
  sem_explicacao: number;
  dias: { data: string; banco: number; tenencia: number; diferenca: number }[];
  primeiro_dia_diferente: string | null;
  dias_sao_pista: boolean;
  sem_extrato: { de: string; ate: string }[];
  dia_em_aberto: boolean;
  no_inicio: { data: string; banco: number; tenencia: number; diferenca: number } | null;
  opcoes_de_acerto: OpcaoDeAcerto[];
  ultimo_ajuste: AjusteDeSaldo | null;
};

export type OpcaoDeAcerto = { opcao: 'inicio_extrato' | 'dia_conferido'; data: string; saldo: number; diferenca_depois: number };

export type AjusteDeSaldo = {
  id: number;
  saldo_anterior: number | null;
  data_anterior: string | null;
  saldo_novo: number;
  data_nova: string;
  feito_por_nome: string | null;
  criado_em: string;
  pode_desfazer: boolean;
};

export type ConferenciaDaImportacao = {
  cartao_conta_id: number;
  conferencia: ConferenciaSaldo | null;
  motivo: 'fatura' | 'arquivo_sem_saldo' | null;
};

// Dívidas de parcelas iguais (consignado)
export interface ParcelaDaDivida {
  /** posição entre as parcelas em vigor (para mostrar: 1ª, 2ª...) */
  ordem?: number;
  /** identifica a parcela nas rotas */
  numero: number;
  vencimento: string;
  valor: number;
  principal: number;
  juros: number;
  paga: boolean;
  /** true se a situação vem só da data de vencimento */
  automatica: boolean;
}

export interface Divida {
  id: number;
  tipo: 'consignado' | 'banco' | 'fatura' | 'outro';
  cartao_conta_id: number | null;
  /** fatura parcelada (tipo fatura), se informada */
  fatura_id?: number | null;
  fatura_mes_referencia?: string | null;
  entrada?: number | null;
  entrada_data?: string | null;
  /** casa dos juros (empréstimo do banco); nulo = juros pessoais */
  casa_id?: number | null;
  descricao: string;
  moeda: string;
  principal: number;
  quantidade_parcelas: number;
  valor_parcela: number;
  primeiro_vencimento: string;
  juros_total: number;
  saldo_devedor: number;
  parcelas_pagas: number;
  proximo_vencimento: string | null;
  quitada?: boolean;
  economia_total?: number;
  antecipacoes?: Antecipacao[];
  parcelas: ParcelaDaDivida[];
}

export interface Antecipacao {
  id: number;
  data: string;
  valor_pago: number;
  total: boolean;
  principal_antes: number;
  principal_depois: number;
  juros: number;
  economia: number;
  novas_parcelas: number | null;
  novo_valor_parcela: number | null;
}

export interface AntecipacaoInput {
  data: string;
  valor_pago: number;
  /** quitação parcial: como o banco recalculou o que sobrou */
  parcelas?: number;
  valor_parcela?: number;
}

export interface AntecipacaoPrevia {
  total: boolean;
  principal_antes: number;
  principal_depois: number;
  juros: number;
  economia: number;
  parcelas_encerradas: number;
  novas: Omit<ParcelaDaDivida, 'paga' | 'automatica'>[];
}

export interface DividaInput {
  descricao: string;
  tipo?: 'consignado' | 'banco' | 'fatura' | 'outro';
  /** tipo banco: a conta de débito de onde a parcela sai; tipo fatura: o cartão de crédito parcelado */
  cartao_conta_id?: number | null;
  /** só no tipo fatura: a fatura que foi parcelada (opcional) */
  fatura_id?: number | null;
  /** só no tipo fatura: a entrada cobrada na fatura a vencer (fora do principal) e a data em que ela entra */
  entrada?: number | null;
  entrada_data?: string | null;
  casa_id?: number | null;
  principal: number;
  parcelas: number;
  valor_parcela: number;
  primeiro_vencimento: string;
}

export interface PreviaDeDivida {
  juros_total: number;
  total_a_pagar: number;
  parcelas: Omit<ParcelaDaDivida, 'paga' | 'automatica'>[];
}

export interface JurosDoAno {
  ano: number;
  juros_do_ano: number;
  juros_pagos: number;
  juros_a_pagar: number;
}
