import type { SaldoAcertoPessoa } from '../types';

export type Transferencia = {
  de_pessoa_id: number;
  de_nome: string;
  para_pessoa_id: number;
  para_nome: string;
  valor: number;
};

/**
 * Uma forma de zerar os saldos com poucas transferências: quem mais deve paga
 * quem mais tem a receber, até acabar. É sugestão; nada é gravado.
 */
export function quemPagaQuem(saldos: SaldoAcertoPessoa[]): Transferencia[] {
  const lado = (sinal: 1 | -1) =>
    saldos
      .map((s) => ({ id: s.pessoa_id, nome: s.nome, falta: Math.round(s.saldo * 100) * sinal }))
      .filter((p) => p.falta > 0)
      .sort((a, b) => b.falta - a.falta || a.nome.localeCompare(b.nome));
  const devedores = lado(-1);
  const credores = lado(1);

  const transferencias: Transferencia[] = [];
  let d = 0;
  let c = 0;
  while (d < devedores.length && c < credores.length) {
    const valor = Math.min(devedores[d].falta, credores[c].falta);
    transferencias.push({
      de_pessoa_id: devedores[d].id,
      de_nome: devedores[d].nome,
      para_pessoa_id: credores[c].id,
      para_nome: credores[c].nome,
      valor: valor / 100,
    });
    devedores[d].falta -= valor;
    credores[c].falta -= valor;
    if (devedores[d].falta === 0) d++;
    if (credores[c].falta === 0) c++;
  }
  return transferencias;
}
