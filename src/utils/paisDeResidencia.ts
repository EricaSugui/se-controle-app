// País onde a pessoa mora (espaço por moeda): decide a moeda do espaço pessoal.
// Plano: se-controle-workspace, docs/planos/espaco-por-moeda.md.

import type { MoedaEstrangeira } from '../types';

export type PaisDeResidencia = 'BR' | 'US' | 'JP';

export const PAISES_DE_RESIDENCIA: { codigo: PaisDeResidencia; nome: string; moeda: MoedaEstrangeira }[] = [
  { codigo: 'BR', nome: 'Brasil', moeda: 'BRL' },
  { codigo: 'US', nome: 'Estados Unidos', moeda: 'USD' },
  { codigo: 'JP', nome: 'Japão', moeda: 'JPY' },
];

/**
 * Só pergunta quando o back diz que ainda não há resposta (`null`). Back sem o
 * campo (`undefined`) não pergunta: não haveria onde gravar.
 */
export const precisaPerguntarPais = (usuario: { pais_residencia?: PaisDeResidencia | null } | null | undefined): boolean =>
  usuario != null && usuario.pais_residencia === null;
