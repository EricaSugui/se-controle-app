import { describe, expect, it } from '@jest/globals';
import { mensagemDeConfirmacaoDoAcerto } from './acertoConfirmacao';

const real = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;
const t = (de: string, para: string, valor: number) => ({ de_pessoa_id: 1, de_nome: de, para_pessoa_id: 2, para_nome: para, valor });

describe('texto da confirmação do acerto', () => {
  it('lista uma linha por repasse sugerido, sem o total acumulado', () => {
    const m = mensagemDeConfirmacaoDoAcerto([t('Ana', 'Bia', 120.5), t('Caio', 'Bia', 30)], real);
    expect(m).toContain('A pagar agora:\n• Ana → Bia: R$ 120,50\n• Caio → Bia: R$ 30,00');
    expect(m).not.toMatch(/participante|total de/);
  });

  it('sem repasse, diz que ninguém precisa pagar nada agora', () => {
    const m = mensagemDeConfirmacaoDoAcerto([], real);
    expect(m.startsWith('Ninguém precisa pagar nada agora.')).toBe(true);
    expect(m).not.toContain('A pagar agora');
  });

  it('diz as duas regras e mantém que o acerto é definitivo', () => {
    const m = mensagemDeConfirmacaoDoAcerto([], real);
    expect(m).toContain('definitiva');
    expect(m).toContain('não poderão mais ser editadas');
    expect(m).toContain('o estorno entra no próximo acerto');
    expect(m).toContain('mesmo com data anterior, entram no próximo acerto');
    expect(m).not.toContain('incluídas posteriormente só poderão ser ajustadas por estorno');
  });
});
