// Avatar de pessoa: círculo com a inicial, cada pessoa de uma cor (como os ícones
// redondos das categorias). A cor sai do id da pessoa, então é a mesma em todas as telas.

export const CORES_DE_AVATAR = [
  '#1E88E5', // azul
  '#E53935', // vermelho
  '#43A047', // verde
  '#FB8C00', // laranja
  '#8E24AA', // roxo
  '#00897B', // verde-água
  '#D81B60', // rosa
  '#6D4C41', // marrom
  '#3949AB', // índigo
  '#7CB342', // verde-limão
];

export function corDaPessoa(id: number): string {
  return CORES_DE_AVATAR[Math.abs(Math.trunc(id)) % CORES_DE_AVATAR.length];
}

/** A primeira letra do nome, em maiúscula ("?" se não houver nome). */
export function inicialDaPessoa(nome: string): string {
  const letra = Array.from(nome.trim())[0];
  return letra ? letra.toLocaleUpperCase('pt-BR') : '?';
}
