import { describe, expect, it } from '@jest/globals';
import { procurarQrNaNota } from './qrDaNota';

describe('procurarQrNaNota', () => {
  it('procura em casa do Brasil ou sem país', () => {
    expect(procurarQrNaNota('BR')).toBe(true);
    expect(procurarQrNaNota(undefined)).toBe(true);
    expect(procurarQrNaNota(null)).toBe(true);
  });

  it('não procura em casa de outro país', () => {
    expect(procurarQrNaNota('US')).toBe(false);
    expect(procurarQrNaNota('JP')).toBe(false);
  });
});
