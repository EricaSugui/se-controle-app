import { describe, expect, it } from '@jest/globals';
import { esperaDaSplash, SPLASH_MINIMO_MS } from './splashWeb';

describe('tempo mínimo da splash na web', () => {
  it('com o app pronto antes do mínimo, espera só o que falta', () => {
    expect(esperaDaSplash(300)).toBe(SPLASH_MINIMO_MS - 300);
  });

  it('com o app pronto depois do mínimo, sai na hora, sem somar espera', () => {
    expect(esperaDaSplash(SPLASH_MINIMO_MS + 500)).toBe(0);
    expect(esperaDaSplash(SPLASH_MINIMO_MS)).toBe(0);
  });

  it('aceita outro mínimo', () => {
    expect(esperaDaSplash(200, 500)).toBe(300);
  });
});
