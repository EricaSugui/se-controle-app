// Onde vale procurar o QR fiscal na foto. O Tenência só entende o da NFC-e
// brasileira; nas casas de outros países a procura só atrasaria o envio.

/** País desconhecido conta como Brasil (o padrão das casas). */
export const procurarQrNaNota = (pais: string | null | undefined) => (pais ?? 'BR') === 'BR';
