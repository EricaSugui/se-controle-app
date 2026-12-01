// NFC-e (fase 3): o que sai do QR code da nota. A leitura do QR é no aparelho;
// aqui só se interpreta o texto. Plano: se-controle-workspace, docs/planos/qr-nfce.md.
//
// O QR online traz o link de consulta do portal da Fazenda do estado, com a chave
// de acesso (44 dígitos) e um hash. Valor e data NÃO vêm no QR.

/** Dígito verificador da chave: módulo 11, pesos de 2 a 9 da direita para a esquerda. */
export function chaveDeAcessoValida(chave: string): boolean {
  if (!/^\d{44}$/.test(chave)) return false;
  let soma = 0;
  let peso = 2;
  for (let i = 42; i >= 0; i--) {
    soma += Number(chave[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  return (resto < 2 ? 0 : 11 - resto) === Number(chave[43]);
}

/** Só https de domínio .gov.br: o app nunca guarda nem abre outro endereço. */
export function urlDeConsultaValida(url: string): boolean {
  if (url.length > 500) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && (u.hostname === 'gov.br' || u.hostname.endsWith('.gov.br'));
  } catch {
    return false;
  }
}

export type LeituraNfce = { chave: string; url: string | null };

/**
 * Interpreta o texto de um QR code. Devolve a chave de acesso (a primeira
 * sequência de 44 dígitos com o dígito verificador certo, em qualquer parte do
 * texto: o formato do link muda de estado para estado) e o link de consulta,
 * se ele for um https de portal .gov.br. null se não for uma NFC-e.
 */
export function lerQrDaNfce(texto: string): LeituraNfce | null {
  let t = texto.trim();
  try {
    t = decodeURIComponent(t);
  } catch {
    // texto com % solto: segue com o original
  }
  for (const m of t.matchAll(/(?<!\d)\d{44}(?!\d)/g)) {
    if (chaveDeAcessoValida(m[0])) {
      const bruto = texto.trim();
      return { chave: m[0], url: urlDeConsultaValida(bruto) ? bruto : null };
    }
  }
  return null;
}

/** "3526 1212 3456 …" para mostrar. */
export function formatarChave(chave: string): string {
  return chave.replace(/(\d{4})(?=\d)/g, '$1 ');
}
