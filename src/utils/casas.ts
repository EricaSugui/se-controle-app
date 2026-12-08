// Espaço pessoal (Casa Pessoal no modelo). Princípio de linguagem: a pessoa
// nunca lê "casa" para o espaço dela; vê "Pessoal" e, em frases, "seu espaço
// pessoal". Especificação: se-controle-workspace,
// docs/planos/casa-pessoal-nucleo.md.

type CasaLike = { id: number; nome: string; pessoal?: boolean };

export const ROTULO_PESSOAL = 'Pessoal';

// Espaço por moeda: cada pessoa tem o espaço pessoal base ("Pessoal", na moeda do país
// onde mora) e, se quiser, um espaço extra por moeda ("Espaço dólar" etc.).
const NOME_DO_ESPACO: Record<string, string> = { BRL: 'Espaço real', USD: 'Espaço dólar', EUR: 'Espaço euro', GBP: 'Espaço libra', JPY: 'Espaço iene' };
export const nomeDoEspacoDaMoeda = (moeda: string): string => NOME_DO_ESPACO[moeda] ?? `Espaço ${moeda}`;

/** O espaço pessoal base (o "Pessoal"); os extras têm o nome da moeda. */
export const ehEspacoBase = (casa: CasaLike): boolean => casa.pessoal === true && casa.nome === ROTULO_PESSOAL;
export const ehEspacoExtra = (casa: CasaLike): boolean => casa.pessoal === true && casa.nome !== ROTULO_PESSOAL;

// Nome para exibir: "Pessoal" no espaço base, o nome da casa nas demais (inclusive
// os espaços extras: "Espaço dólar").
export function nomeCasa(casa: CasaLike): string {
  return ehEspacoBase(casa) ? ROTULO_PESSOAL : casa.nome;
}

// "Pessoal" primeiro, depois os espaços extras, depois as compartilhadas, cada
// grupo na ordem em que vieram.
export function ordenarCasas<T extends CasaLike>(casas: T[]): T[] {
  return [...casas.filter(ehEspacoBase), ...casas.filter(ehEspacoExtra), ...casas.filter((c) => !c.pessoal)];
}

// Só as casas compartilhadas (Mais → Casas, visibilidade de cartões, chip
// "Casa" das recorrências).
export function casasCompartilhadas<T extends CasaLike>(casas: T[]): T[] {
  return casas.filter((c) => !c.pessoal);
}

// Só o espaço pessoal (quem não criou nem entrou em nenhuma casa): os
// formulários não mostram a escolha "Lançar em" / "Pertence a".
export function soEspacoPessoal(casas: CasaLike[]): boolean {
  return casas.length === 1 && casas[0].pessoal === true;
}

// O espaço base (o "Pessoal"); só se não houver, qualquer espaço pessoal.
export function espacoPessoal<T extends CasaLike>(casas: T[]): T | undefined {
  return casas.find(ehEspacoBase) ?? casas.find((c) => c.pessoal);
}

/**
 * Ao cadastrar uma conta numa moeda: a pessoa já tem casa nessa moeda (o aviso
 * diz em quais a conta ficará disponível) ou o app oferece criar o espaço dela.
 */
export function espacoDaMoedaDaConta<T extends CasaLike & { moeda?: string }>(casas: T[], moeda: string): { criar: boolean; nomeDoEspaco: string; casasDisponiveis: string[] } {
  const daMoeda = casas.filter((c) => (c.moeda ?? 'BRL') === moeda);
  return { criar: daMoeda.length === 0, nomeDoEspaco: nomeDoEspacoDaMoeda(moeda), casasDisponiveis: ordenarCasas(daMoeda).map(nomeCasa) };
}

// Casa que já vem escolhida num formulário novo: a única opção, se houver uma
// só; senão a casa principal do Perfil (se estiver entre as opções); senão o
// "Pessoal", se todas as opções são espaços da própria pessoa; senão nenhuma.
export function casaInicial(casas: CasaLike[], casaPrincipalId: number | null | undefined): number | null {
  if (casas.length === 1) return casas[0].id;
  if (casaPrincipalId != null && casas.some((c) => c.id === casaPrincipalId)) return casaPrincipalId;
  if (casas.every((c) => c.pessoal)) return casas.find(ehEspacoBase)?.id ?? null;
  return null;
}

/**
 * Texto sob a escolha de moeda no cadastro de conta. Em reais, com casa em reais,
 * não há o que avisar.
 */
export function avisoDaMoedaDaConta(espaco: { criar: boolean; nomeDoEspaco: string; casasDisponiveis: string[] }, moeda: string): string | null {
  if (espaco.criar) return `Você ainda não tem espaço nesta moeda: ao salvar, vamos criar o ${espaco.nomeDoEspaco}.`;
  if (moeda === 'BRL') return null;
  return `Esta conta fica disponível em: ${espaco.casasDisponiveis.join(', ')}.`;
}
