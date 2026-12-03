import { useEffect, useState } from 'react';
import { useAuth } from '@/src/context/AuthContext';
import { getRecursosDeComprovantes } from '@/src/services/api/comprovantes';

// uma pergunta só por pessoa e sessão, para todas as linhas da lista (a leitura é liberada por conta)
let guardada: { pessoa: string; resposta: Promise<boolean> } | null = null;

/** Depois de liberar ou revogar no painel: a próxima tela pergunta de novo. */
export function esquecerLeituraDisponivel() {
  guardada = null;
}

function perguntar(pessoa: string): Promise<boolean> {
  if (guardada?.pessoa !== pessoa) {
    const resposta = getRecursosDeComprovantes()
      .then((r) => r.leitura === true)
      .catch(() => {
        guardada = null; // falhou (sem rede, back antigo): esconde agora e pergunta de novo depois
        return false;
      });
    guardada = { pessoa, resposta };
  }
  return guardada.resposta;
}

/** Se a leitura da nota (OCR) vale para quem está usando. Começa em false: o botão só aparece com a confirmação do servidor. */
export function useLeituraDisponivel(): boolean {
  const pessoa = useAuth().user?.id;
  const [disponivel, setDisponivel] = useState(false);
  useEffect(() => {
    let ativo = true;
    setDisponivel(false);
    if (pessoa != null) perguntar(pessoa).then((d) => ativo && setDisponivel(d));
    return () => {
      ativo = false;
    };
  }, [pessoa]);
  return disponivel;
}
