import type { Transferencia } from './quemPagaQuem';

/**
 * Texto da janela "Confirmar acerto de contas". Mostra só o que há para pagar
 * agora (o total acumulado confundia) e as duas regras de despesa depois da
 * confirmação: a do acerto não se edita (cancela-se, e o estorno entra no
 * próximo) e a lançada depois entra no próximo acerto, mesmo com data antiga.
 */
export function mensagemDeConfirmacaoDoAcerto(transferencias: Transferencia[], formatar: (valor: number) => string): string {
  const aPagar = transferencias.length === 0
    ? 'Ninguém precisa pagar nada agora.'
    : `A pagar agora:\n${transferencias.map((t) => `• ${t.de_nome} → ${t.para_nome}: ${formatar(t.valor)}`).join('\n')}`;
  return `${aPagar}\n\n`
    + 'Esta ação é definitiva: o acerto será salvo como um relatório e não poderá ser cancelado.\n\n'
    + 'As despesas deste acerto não poderão mais ser editadas. Para corrigir uma delas, cancele-a: o estorno entra no próximo acerto. '
    + 'Despesas lançadas a partir de agora, mesmo com data anterior, entram no próximo acerto.';
}
