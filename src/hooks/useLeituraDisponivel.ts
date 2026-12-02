import { useEffect, useState } from 'react';
import { getRecursosDeComprovantes } from '@/src/services/api/comprovantes';

// uma pergunta só por sessão, para todas as linhas da lista
let resposta: Promise<boolean> | null = null;

function perguntar(): Promise<boolean> {
  resposta ??= getRecursosDeComprovantes()
    .then((r) => r.leitura === true)
    .catch(() => {
      resposta = null; // falhou (sem rede, back antigo): esconde agora e pergunta de novo depois
      return false;
    });
  return resposta;
}

/** Se o ambiente lê notas (OCR). Começa em false: o botão só aparece com a confirmação do servidor. */
export function useLeituraDisponivel(): boolean {
  const [disponivel, setDisponivel] = useState(false);
  useEffect(() => {
    let ativo = true;
    perguntar().then((d) => ativo && setDisponivel(d));
    return () => {
      ativo = false;
    };
  }, []);
  return disponivel;
}
