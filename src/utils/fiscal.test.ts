import { describe, expect, it } from '@jest/globals';
import { anosParaRevisao, avisoDoPacote, naturezaSugerida, nomeDaNatureza, pendenciasDoItem, periodoDoAno, rotuloDoStatus } from './fiscal';
import type { NaturezaFiscal } from '../types';

const saude: NaturezaFiscal = { id: 1, codigo: 'saude', nome: 'Saúde', categoria_ids: [10] };
const educacao: NaturezaFiscal = { id: 2, codigo: 'educacao', nome: 'Educação', categoria_ids: [11] };

describe('fiscal', () => {
  it('rótulos do status', () => {
    expect(rotuloDoStatus('dedutivel')).toBe('Dedutível');
    expect(rotuloDoStatus('nao_dedutivel')).toBe('Não dedutível');
    expect(rotuloDoStatus(null)).toBe('Sem revisão');
    expect(rotuloDoStatus(undefined)).toBe('Sem revisão');
  });

  it('a categoria sugere a natureza só quando é uma única', () => {
    expect(naturezaSugerida([saude, educacao], 10)).toBe(saude);
    expect(naturezaSugerida([saude, educacao], 99)).toBeNull();
    expect(naturezaSugerida([saude, educacao], null)).toBeNull();
    // duas naturezas para a mesma categoria: quem decide é a pessoa
    expect(naturezaSugerida([saude, { ...educacao, categoria_ids: [10] }], 10)).toBeNull();
    expect(naturezaSugerida([], 10)).toBeNull(); // país sem catálogo
  });

  it('nome da natureza pelo id', () => {
    expect(nomeDaNatureza([saude, educacao], 2)).toBe('Educação');
    expect(nomeDaNatureza([saude], 9)).toBeNull();
    expect(nomeDaNatureza([saude], null)).toBeNull();
  });

  it('ano a revisar: na época de declarar é o anterior; depois, o corrente', () => {
    expect(anosParaRevisao('2027-03-15')).toEqual({ anos: [2027, 2026, 2025], padrao: 2026 });
    expect(anosParaRevisao('2027-06-30').padrao).toBe(2026);
    expect(anosParaRevisao('2027-07-01').padrao).toBe(2027);
    expect(anosParaRevisao('2026-11-30').padrao).toBe(2026);
  });

  it('pendências só existem em despesa dedutível', () => {
    const completa = { fiscal_status: 'dedutivel' as const, beneficiario_id: 3, comprovantes: 1, comprovantes_com_emitente: 1 };
    expect(pendenciasDoItem(completa)).toEqual([]);
    expect(pendenciasDoItem({ ...completa, beneficiario_id: null })).toEqual(['sem beneficiário']);
    expect(pendenciasDoItem({ ...completa, comprovantes: 0, comprovantes_com_emitente: 0 })).toEqual(['sem comprovante']);
    expect(pendenciasDoItem({ ...completa, comprovantes_com_emitente: 0 })).toEqual(['sem CPF/CNPJ do prestador']);
    expect(pendenciasDoItem({ fiscal_status: 'dedutivel', beneficiario_id: null, comprovantes: 0, comprovantes_com_emitente: 0 })).toEqual(['sem beneficiário', 'sem comprovante']);
    expect(pendenciasDoItem({ ...completa, fiscal_status: 'nao_dedutivel', beneficiario_id: null, comprovantes: 0 })).toEqual([]);
    expect(pendenciasDoItem({ ...completa, fiscal_status: null, comprovantes: 0 })).toEqual([]);
  });
});

describe('pacote fiscal (C4c)', () => {
  it('o ano inteiro vira o período', () => {
    expect(periodoDoAno(2027)).toEqual({ de: '2027-01-01', ate: '2027-12-31' });
  });

  it('avisa quando não há dedutíveis ou quando ainda há o que revisar', () => {
    expect(avisoDoPacote({ pendentes: 0, dedutiveis: 0 })).toMatch(/Ainda não há despesas marcadas/);
    expect(avisoDoPacote({ pendentes: 1, dedutiveis: 4 })).toBe('Ainda há 1 despesa para revisar; ela não entra no pacote.');
    expect(avisoDoPacote({ pendentes: 3, dedutiveis: 4 })).toBe('Ainda há 3 despesas para revisar; elas não entram no pacote.');
    expect(avisoDoPacote({ pendentes: 0, dedutiveis: 4 })).toBeNull();
  });
});
