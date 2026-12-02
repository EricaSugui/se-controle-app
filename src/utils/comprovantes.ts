// Regras de tela dos comprovantes (P3, C1). Plano: se-controle-workspace,
// docs/planos/comprovantes.md, seção 8.

import type { CandidatosDaNota, Comprovante, ComprovanteSugestao, DespesaCandidataDaNota, MoedaEstrangeira, PreenchimentoDaNota } from '../types';
import { formatDate } from './formatters';
import { MESES_COMPETENCIA } from './competencia';
import { formatarEmMoeda, type CamposMoeda } from './moeda';
import { formatarChave } from './nfce';

/** Foto ou PDF; o back confere o tipo pelos bytes e recusa o resto. */
export const ACEITAR_COMPROVANTE = 'image/*,application/pdf,.heic,.heif';

/** Limite do back: 10 MB de arquivo já decodificado. */
export const TAMANHO_MAXIMO_COMPROVANTE = 10 * 1024 * 1024;

export const tamanhoCabe = (bytes: number) => bytes <= TAMANHO_MAXIMO_COMPROVANTE;

/** "850 KB", "2,4 MB". */
export function textoTamanho(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
}

export const ehPdf = (c: Pick<Comprovante, 'tipo_conteudo'>) => c.tipo_conteudo === 'application/pdf';

/** O que dá nome ao comprovante na lista: o estabelecimento, senão o nome do arquivo. */
export function tituloDoComprovante(c: Pick<Comprovante, 'estabelecimento' | 'nome_original' | 'tipo_conteudo'>): string {
  return c.estabelecimento?.trim() || c.nome_original?.trim() || (c.tipo_conteudo === 'application/pdf' ? 'Comprovante em PDF' : 'Foto do comprovante');
}

/** "25/11/2026 · R$ 45,90 · 850 KB", só com o que existe. */
export function detalheDoComprovante(c: Pick<Comprovante, 'data_documento' | 'valor' | 'moeda' | 'tamanho_bytes'>): string {
  return [
    c.data_documento ? formatDate(c.data_documento) : null,
    c.valor != null ? formatarEmMoeda(Number(c.valor), c.moeda ?? 'BRL') : null,
    textoTamanho(c.tamanho_bytes),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** CPF ou CNPJ com pontuação, para mostrar. */
export function formatarDocumento(digitos: string | null | undefined): string {
  if (!digitos) return '';
  if (digitos.length === 11) return digitos.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (digitos.length === 14) return digitos.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  return digitos;
}

/** O que a nota diz, em linhas de detalhe (só as preenchidas). */
export function linhasDaSugestao(c: Comprovante): { rotulo: string; valor: string }[] {
  return [
    c.estabelecimento ? { rotulo: 'Estabelecimento', valor: c.estabelecimento } : null,
    c.documento_emitente ? { rotulo: 'CPF/CNPJ do emitente', valor: formatarDocumento(c.documento_emitente) } : null,
    c.data_documento ? { rotulo: 'Data da nota', valor: formatDate(c.data_documento) } : null,
    c.valor != null ? { rotulo: 'Valor da nota', valor: formatarEmMoeda(Number(c.valor), c.moeda ?? 'BRL') } : null,
    c.observacao ? { rotulo: 'Observação', valor: c.observacao } : null,
    c.chave_acesso ? { rotulo: 'Chave da NFC-e', valor: formatarChave(c.chave_acesso) } : null,
  ].filter((l): l is { rotulo: string; valor: string } => l !== null);
}

/** Aviso quando o arquivo já existia na casa; null se é novo. */
export function textoAvisos(avisos: string[]): string | null {
  return avisos.length > 0 ? avisos.join(' ') : null;
}

/** Prefixo "data:...;base64," do FileReader fora. */
export function base64DoDataUrl(dataUrl: string): string {
  const virgula = dataUrl.indexOf(',');
  return dataUrl.startsWith('data:') && virgula >= 0 ? dataUrl.slice(virgula + 1) : dataUrl;
}

/** Tamanho aproximado em bytes de um base64 (sem decodificar). */
export function bytesDoBase64(base64: string): number {
  const limpo = base64.replace(/\s/g, '');
  const padding = limpo.endsWith('==') ? 2 : limpo.endsWith('=') ? 1 : 0;
  return Math.floor((limpo.length * 3) / 4) - padding;
}

/** Competência (MMM-AA) deslocada em meses: deslocarCompetencia('JAN-27', -1) → 'DEZ-26'. */
export function deslocarCompetencia(competencia: string, meses: number): string {
  const [mmm, aa] = competencia.split('-');
  const indice = MESES_COMPETENCIA.indexOf(mmm);
  if (indice < 0 || !/^\d{2}$/.test(aa ?? '')) return competencia;
  const total = Number(aa) * 12 + indice + meses;
  const ano = Math.floor(total / 12);
  return `${MESES_COMPETENCIA[((total % 12) + 12) % 12]}-${String(((ano % 100) + 100) % 100).padStart(2, '0')}`;
}

// ─── Formulário "dados da nota" ───────────────────────────────────────────
// O que a nota diz (sugestão), separado da despesa. Texto e números do
// formulário viram o corpo do PUT /comprovantes/:id.

export type MoedaDaNota = 'BRL' | MoedaEstrangeira;

export type DadosDaNota = {
  estabelecimento: string;
  documento: string; // CPF ou CNPJ, com ou sem pontuação
  dataDocumento: string; // AAAA-MM-DD ou ''
  valor: number | null;
  moeda: MoedaDaNota;
  observacao: string;
};

export function dadosDaNota(c: Pick<Comprovante, 'estabelecimento' | 'documento_emitente' | 'data_documento' | 'valor' | 'moeda' | 'observacao'>): DadosDaNota {
  return {
    estabelecimento: c.estabelecimento ?? '',
    documento: formatarDocumento(c.documento_emitente),
    dataDocumento: c.data_documento ? c.data_documento.slice(0, 10) : '',
    valor: c.valor != null ? Number(c.valor) : null,
    moeda: c.moeda ?? 'BRL',
    observacao: c.observacao ?? '',
  };
}

/**
 * O que a leitura da nota achou entra no formulário "dados da nota" (a pessoa confere e salva). Só
 * preenche o que a leitura achou; o CPF/CNPJ e a observação não são tocados. Valor sem moeda
 * mantém a moeda que já estava.
 */
export function aplicarCandidatos(dados: DadosDaNota, c: CandidatosDaNota): DadosDaNota {
  return {
    ...dados,
    estabelecimento: c.estabelecimento ?? dados.estabelecimento,
    dataDocumento: c.data_documento ?? dados.dataDocumento,
    valor: c.valor ?? dados.valor,
    moeda: c.valor != null && c.moeda ? c.moeda : dados.moeda,
  };
}

/** Quantos dos 4 campos a leitura achou (0 = não leu nada). */
export function quantosCandidatos(c: CandidatosDaNota): number {
  return [c.estabelecimento, c.data_documento, c.valor].filter((v) => v != null).length;
}

const soDigitos = (t: string) => t.replace(/\D/g, '');

/** null se está certo (ou vazio); senão a mensagem. */
export function erroDoDocumento(documento: string): string | null {
  const n = soDigitos(documento).length;
  return n === 0 || n === 11 || n === 14 ? null : 'Informe um CPF (11 dígitos) ou um CNPJ (14 dígitos).';
}

/** Corpo do PUT: tudo explícito, vazio vira null (limpa). Moeda só vale com valor. */
// chave_acesso e url_consulta ficam de fora de propósito: omitido mantém, e o formulário não os edita
export function dadosParaApi(d: DadosDaNota): Required<Omit<ComprovanteSugestao, 'chave_acesso' | 'url_consulta'>> {
  const digitos = soDigitos(d.documento);
  return {
    estabelecimento: d.estabelecimento.trim() || null,
    documento_emitente: digitos || null,
    data_documento: d.dataDocumento || null,
    valor: d.valor,
    moeda: d.valor != null ? d.moeda : null,
    observacao: d.observacao.trim() || null,
  };
}

export const temDadosDaNota = (c: Parameters<typeof dadosDaNota>[0]) =>
  Object.values(dadosParaApi(dadosDaNota(c))).some((v) => v !== null);

// ─── C2: sugerir a despesa que combina ────────────────────────────────────

/** Valores com que a despesa nova abre, vindos da nota (sem conta nem valor obrigatório). */
export type PreValoresDeNota = {
  /** Nota em reais: o valor. Em outra moeda fica vazio e a cotação sugerida preenche (estimado). */
  valorParcela: number | null;
  data: string;
  descricao: string;
  casaId: number;
  totalParcelas: '1';
} & Partial<CamposMoeda>;

/**
 * O que a nota diz vira o início da despesa nova. Sem data na nota, vale hoje.
 * Em outra moeda é só à vista, com a conversão estimada até a fatura ou o
 * extrato confirmarem.
 */
export function preValoresDeNota(p: PreenchimentoDaNota, casaId: number, hoje: string): PreValoresDeNota {
  const base = { data: p.data ?? hoje, descricao: p.descricao ?? '', casaId, totalParcelas: '1' as const };
  if (p.moeda_original && p.valor_original != null) {
    return {
      ...base,
      valorParcela: null,
      moedaOriginal: p.moeda_original,
      valorOriginal: p.valor_original,
      conversao: 'estimada',
      conversaoFonte: null,
    };
  }
  return { ...base, valorParcela: p.valor_parcela ?? null };
}

/** "Padaria Sol · 25/11/2026 · R$ 45,90 · 1 dia de diferença · já tem comprovante". */
export function textoDaCandidata(c: DespesaCandidataDaNota): string {
  const dias = c.dias_de_diferenca;
  return [
    c.descricao?.trim() || c.categoria_nome || 'Despesa sem descrição',
    formatDate(c.data),
    c.moeda_original && c.valor_original != null
      ? `${formatarEmMoeda(Number(c.valor_original), c.moeda_original)} (${formatarEmMoeda(Number(c.valor))})`
      : formatarEmMoeda(Number(c.valor)),
    dias == null ? null : dias === 0 ? 'mesma data' : `${dias} ${dias === 1 ? 'dia' : 'dias'} de diferença`,
    c.ja_tem_comprovante ? 'já tem comprovante' : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

// ─── C3: pacote para o contador ───────────────────────────────────────────

export type PeriodoRapido = { rotulo: string; de: string; ate: string };

const pad = (n: number) => String(n).padStart(2, '0');
const diaISO = (ano: number, mes: number, dia: number) => `${ano}-${pad(mes)}-${pad(dia)}`;
const ultimoDia = (ano: number, mes: number) => new Date(ano, mes, 0).getDate(); // mes 1-12

/** Atalhos de período a partir de hoje (AAAA-MM-DD): este mês, mês passado, este ano e ano passado. */
export function periodosRapidos(hoje: string): PeriodoRapido[] {
  const [ano, mes] = hoje.split('-').map(Number);
  const anterior = mes === 1 ? { ano: ano - 1, mes: 12 } : { ano, mes: mes - 1 };
  return [
    { rotulo: 'Este mês', de: diaISO(ano, mes, 1), ate: diaISO(ano, mes, ultimoDia(ano, mes)) },
    { rotulo: 'Mês passado', de: diaISO(anterior.ano, anterior.mes, 1), ate: diaISO(anterior.ano, anterior.mes, ultimoDia(anterior.ano, anterior.mes)) },
    { rotulo: 'Este ano', de: diaISO(ano, 1, 1), ate: diaISO(ano, 12, 31) },
    { rotulo: 'Ano passado', de: diaISO(ano - 1, 1, 1), ate: diaISO(ano - 1, 12, 31) },
  ];
}

/** null se o período serve; senão o que falta. */
export function erroDoPeriodo(de: string, ate: string): string | null {
  if (!de || !ate) return 'Escolha a data inicial e a final.';
  return de > ate ? 'A data inicial não pode ser depois da final.' : null;
}

export const caminhoDaExportacao = (casaId: number, de: string, ate: string, incluirArquivados = false, etiquetas: string[] = [], pastas = false) =>
  `/comprovantes/exportacao?casa_id=${casaId}&de=${de}&ate=${ate}${incluirArquivados ? '&arquivados=true' : ''}` +
  `${etiquetas.length > 0 ? `&etiquetas=${encodeURIComponent(etiquetas.join(','))}` : ''}${pastas ? '&pastas=true' : ''}`;
