import { useEffect, useState } from 'react';
import { useAuth } from '@/src/context/AuthContext';
import { getRecursosDeComprovantes } from '@/src/services/api/comprovantes';

type Recursos = { leitura: boolean; envio: boolean };

// uma pergunta só por pessoa e sessão, para todas as linhas da lista (a liberação é por conta)
let guardada: { pessoa: string; resposta: Promise<Recursos> } | null = null;

/** Depois de liberar ou revogar no painel: a próxima tela pergunta de novo. */
export function esquecerRecursosDeComprovantes() {
  guardada = null;
}

function perguntar(pessoa: string): Promise<Recursos> {
  if (guardada?.pessoa !== pessoa) {
    const resposta = getRecursosDeComprovantes()
      // back anterior ao envio por grupo não manda o campo: todos enviam
      .then((r) => ({ leitura: r.leitura === true, envio: r.envio !== false }))
      .catch(() => {
        guardada = null; // falhou (sem rede, back antigo): pergunta de novo depois
        // a leitura se esconde; o envio fica, porque o servidor confere
        return { leitura: false, envio: true };
      });
    guardada = { pessoa, resposta };
  }
  return guardada.resposta;
}

/** null enquanto o servidor não respondeu. */
function useRecursos(): Recursos | null {
  const pessoa = useAuth().user?.id;
  const [recursos, setRecursos] = useState<Recursos | null>(null);
  useEffect(() => {
    let ativo = true;
    setRecursos(null);
    if (pessoa != null) perguntar(pessoa).then((r) => ativo && setRecursos(r));
    return () => {
      ativo = false;
    };
  }, [pessoa]);
  return recursos;
}

/** Se a leitura da nota (OCR) vale para quem está usando. Começa em false: o botão só aparece com a confirmação do servidor. */
export function useLeituraDisponivel(): boolean {
  return useRecursos()?.leitura ?? false;
}

/** Se a pessoa pode enviar comprovante; null enquanto não se sabe. */
export function useEnvioDisponivel(): boolean | null {
  return useRecursos()?.envio ?? null;
}
