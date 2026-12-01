import { describe, expect, it } from '@jest/globals';
import { recursoLigado } from './recursos';

describe('recursoLigado', () => {
  it('só liga com o texto "true"', () => {
    expect(recursoLigado('true')).toBe(true);
    expect(recursoLigado('false')).toBe(false);
    expect(recursoLigado('1')).toBe(false);
    expect(recursoLigado('')).toBe(false);
    expect(recursoLigado(undefined)).toBe(false);
  });
});
