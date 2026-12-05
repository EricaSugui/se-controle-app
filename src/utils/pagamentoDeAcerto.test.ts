import { describe, expect, it } from '@jest/globals';
import { cabePagamentoDeAcerto, casaInicial, textoDiasDeDiferenca } from './pagamentoDeAcerto';

const casa = (id: number) => ({ casa_id: id, casa_nome: `Casa ${id}`, pessoas: [{ id: 2, nome: 'Bia' }] });

describe('pagamento de acerto na revisão', () => {
  it('escolhe a casa sozinho só quando há uma', () => {
    expect(casaInicial([casa(1)])).toBe(1);
    expect(casaInicial([casa(1), casa(2)])).toBeNull();
    expect(casaInicial([])).toBeNull();
  });

  it('aparece em conta com casa compartilhada, nunca em fatura', () => {
    expect(cabePagamentoDeAcerto({}, [casa(1)], 'debito')).toBe(true);
    expect(cabePagamentoDeAcerto({}, [], 'debito')).toBe(false);
    expect(cabePagamentoDeAcerto({}, [casa(1)], 'credito')).toBe(false);
  });

  it('descreve a diferença de dias', () => {
    expect(textoDiasDeDiferenca(0)).toBe('');
    expect(textoDiasDeDiferenca(1)).toBe(' (1 dia de diferença)');
    expect(textoDiasDeDiferenca(3)).toBe(' (3 dias de diferença)');
  });
});
