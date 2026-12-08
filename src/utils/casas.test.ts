import { describe, expect, it } from '@jest/globals';
import { avisoDaMoedaDaConta, casaInicial, casasCompartilhadas, espacoDaMoedaDaConta, espacoPessoal, nomeCasa, ordenarCasas, soEspacoPessoal } from './casas';

const minhaCasa = { id: 1, nome: 'Minha Casa' };
const mamae = { id: 2, nome: 'Casa da mamãe' };
const pessoal = { id: 6, nome: 'Pessoal', pessoal: true };

describe('casas e espaço pessoal', () => {
  it('o espaço pessoal aparece como "Pessoal"; as casas, pelo nome', () => {
    expect(nomeCasa(pessoal)).toBe('Pessoal');
    expect(nomeCasa(minhaCasa)).toBe('Minha Casa');
  });

  it('"Pessoal" vem primeiro, as demais mantêm a ordem', () => {
    expect(ordenarCasas([minhaCasa, pessoal, mamae]).map((c) => c.id)).toEqual([6, 1, 2]);
    expect(ordenarCasas([minhaCasa, mamae]).map((c) => c.id)).toEqual([1, 2]);
  });

  it('separa o espaço pessoal das casas compartilhadas', () => {
    expect(casasCompartilhadas([pessoal, minhaCasa]).map((c) => c.id)).toEqual([1]);
    expect(espacoPessoal([minhaCasa, pessoal])?.id).toBe(6);
    expect(espacoPessoal([minhaCasa])).toBeUndefined();
  });
});

describe('soEspacoPessoal', () => {
  it('só quando a única opção é o espaço pessoal', () => {
    expect(soEspacoPessoal([pessoal])).toBe(true);
    expect(soEspacoPessoal([pessoal, minhaCasa])).toBe(false);
    expect(soEspacoPessoal([minhaCasa])).toBe(false);
    expect(soEspacoPessoal([])).toBe(false);
  });
});

describe('casaInicial', () => {
  it('a única opção, se houver uma só', () => {
    expect(casaInicial([pessoal], null)).toBe(6);
  });

  it('a casa principal, se estiver entre as opções', () => {
    expect(casaInicial([pessoal, minhaCasa, mamae], 2)).toBe(2);
    expect(casaInicial([pessoal, minhaCasa], 6)).toBe(6);
  });

  it('nenhuma, sem casa principal ou se ela não está entre as opções', () => {
    expect(casaInicial([pessoal, minhaCasa], null)).toBeNull();
    expect(casaInicial([pessoal, minhaCasa], 99)).toBeNull();
  });
});

describe('espaço por moeda', () => {
  const base = { id: 1, nome: 'Pessoal', pessoal: true, moeda: 'BRL' };
  const dolar = { id: 2, nome: 'Espaço dólar', pessoal: true, moeda: 'USD' };
  const compartilhada = { id: 3, nome: 'Casa EUA', moeda: 'USD' };

  it('o extra mostra o próprio nome; o base, "Pessoal"', () => {
    expect(nomeCasa(base)).toBe('Pessoal');
    expect(nomeCasa(dolar)).toBe('Espaço dólar');
  });

  it('ordem: base, extras, compartilhadas', () => {
    expect(ordenarCasas([compartilhada, dolar, base]).map((c) => c.id)).toEqual([1, 2, 3]);
  });

  it('o espaço base é o "Pessoal", mesmo com extras antes na lista', () => {
    expect(espacoPessoal([dolar, base])?.id).toBe(1);
  });

  it('com dois espaços pessoais a escolha de onde lançar aparece', () => {
    expect(soEspacoPessoal([base])).toBe(true);
    expect(soEspacoPessoal([base, dolar])).toBe(false);
  });

  it('conta em moeda sem casa: oferece criar o espaço; com casa, diz onde fica disponível', () => {
    expect(espacoDaMoedaDaConta([base], 'USD')).toEqual({ criar: true, nomeDoEspaco: 'Espaço dólar', casasDisponiveis: [] });
    expect(espacoDaMoedaDaConta([base, dolar, compartilhada], 'USD')).toEqual({ criar: false, nomeDoEspaco: 'Espaço dólar', casasDisponiveis: ['Espaço dólar', 'Casa EUA'] });
    expect(espacoDaMoedaDaConta([base], 'BRL').criar).toBe(false);
    expect(espacoDaMoedaDaConta([{ id: 9, nome: 'Casa antiga' }], 'BRL').criar).toBe(false); // sem moeda = reais
  });

  it('as casas compartilhadas continuam sem os espaços extras', () => {
    expect(casasCompartilhadas([base, dolar, compartilhada]).map((c) => c.id)).toEqual([3]);
  });
});

describe('aviso da moeda no cadastro de conta', () => {
  it('sem casa na moeda, anuncia o espaço que vai nascer', () => {
    expect(avisoDaMoedaDaConta({ criar: true, nomeDoEspaco: 'Espaço dólar', casasDisponiveis: [] }, 'USD')).toBe(
      'Você ainda não tem espaço nesta moeda: ao salvar, vamos criar o Espaço dólar.'
    );
  });

  it('com casa na moeda, diz onde a conta fica; em reais, nada', () => {
    const comCasa = { criar: false, nomeDoEspaco: 'Espaço dólar', casasDisponiveis: ['Casa EUA'] };
    expect(avisoDaMoedaDaConta(comCasa, 'USD')).toBe('Esta conta fica disponível em: Casa EUA.');
    expect(avisoDaMoedaDaConta(comCasa, 'BRL')).toBeNull();
  });
});

describe('casa inicial com mais de um espaço pessoal', () => {
  const base = { id: 1, nome: 'Pessoal', pessoal: true };
  const dolar = { id: 2, nome: 'Espaço dólar', pessoal: true };

  it('só com espaços próprios, vem o "Pessoal"; a principal ainda vence', () => {
    expect(casaInicial([dolar, base], null)).toBe(1);
    expect(casaInicial([base, dolar], 2)).toBe(2);
  });

  it('com casa compartilhada e sem principal, nada vem escolhido', () => {
    expect(casaInicial([base, dolar, { id: 3, nome: 'Casa', pessoal: false }], null)).toBeNull();
  });
});
