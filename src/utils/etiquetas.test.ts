import { describe, expect, it } from '@jest/globals';
import { avisoDePastas, chaveDaEtiqueta, erroDaEtiqueta, sugestoesDeEtiqueta } from './etiquetas';

describe('chaveDaEtiqueta', () => {
  it('ignora acento, maiúscula e espaço sobrando', () => {
    expect(chaveDaEtiqueta(' MÉDICO ')).toBe('medico');
    expect(chaveDaEtiqueta('Doações  Igreja')).toBe('doacoes igreja');
  });
});

describe('erroDaEtiqueta', () => {
  it('aceita uma etiqueta boa', () => {
    expect(erroDaEtiqueta('Médico', [])).toBeNull();
  });

  it('recusa vazia, comprida, com separador, repetida (sem acento nem maiúscula) e a sexta', () => {
    expect(erroDaEtiqueta('  ', [])).toMatch(/Escreva/);
    expect(erroDaEtiqueta('x'.repeat(31), [])).toMatch(/até 30/);
    expect(erroDaEtiqueta('a,b', [])).toMatch(/vírgula/);
    expect(erroDaEtiqueta('a/b', [])).toMatch(/barra/);
    expect(erroDaEtiqueta('medico', ['Médico'])).toMatch(/já está/);
    expect(erroDaEtiqueta('f', ['a', 'b', 'c', 'd', 'e'])).toMatch(/No máximo 5/);
  });
});

describe('sugestoesDeEtiqueta', () => {
  const usadas = [{ etiqueta: 'Médico' }, { etiqueta: 'Doações' }, { etiqueta: 'Negócio' }];

  it('sugere as já usadas que ainda não estão na nota', () => {
    expect(sugestoesDeEtiqueta(usadas, ['Médico'], '')).toEqual(['Doações', 'Negócio']);
  });

  it('filtra pelo que a pessoa digita, sem acento nem maiúscula', () => {
    expect(sugestoesDeEtiqueta(usadas, [], 'doa')).toEqual(['Doações']);
    expect(sugestoesDeEtiqueta(usadas, [], 'NEGO')).toEqual(['Negócio']);
    expect(sugestoesDeEtiqueta(usadas, [], 'zzz')).toEqual([]);
  });
});

describe('avisoDePastas', () => {
  it('só avisa com duas ou mais etiquetas, dizendo para quantas pastas e que é o mesmo arquivo', () => {
    expect(avisoDePastas([])).toBeNull();
    expect(avisoDePastas(['Médico'])).toBeNull();
    expect(avisoDePastas(['Médico', 'Dedutível'])).toBe('Esta nota irá para 2 pastas no pacote (Médico, Dedutível): o mesmo arquivo, copiado em cada uma.');
  });
});
