import { describe, expect, it } from '@jest/globals';
import { brutoDaReceita, mensagemDeExclusaoDaReceita } from './receita';

describe('bruto da receita', () => {
  it('é o líquido mais os descontos, sem erro de centavos', () => {
    expect(brutoDaReceita(4321.1, 678.9)).toBe(5000);
    expect(brutoDaReceita(0.1, 0.2)).toBe(0.3);
  });

  it('sem descontos ou sem líquido, não há bruto', () => {
    expect(brutoDaReceita(1000, null)).toBeNull();
    expect(brutoDaReceita(1000, 0)).toBeNull();
    expect(brutoDaReceita(null, 50)).toBeNull();
  });
});

describe('mensagemDeExclusaoDaReceita', () => {
  it('cita a descrição, ou a origem, e avisa que não volta', () => {
    expect(mensagemDeExclusaoDaReceita({ observacao: 'Bônus', origem_nome: 'Salário' })).toBe('Deseja excluir esta receita (Bônus)? Esta ação não pode ser desfeita.');
    expect(mensagemDeExclusaoDaReceita({ observacao: null, origem_nome: 'Salário' })).toContain('(Salário)');
    expect(mensagemDeExclusaoDaReceita({ observacao: null, origem_nome: null })).toBe('Deseja excluir esta receita? Esta ação não pode ser desfeita.');
  });
});
