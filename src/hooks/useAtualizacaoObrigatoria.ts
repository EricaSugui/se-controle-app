import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import { lerVersaoPublicada } from '@/src/services/versaoPublicada';
import { atualizacaoObrigatoria } from '@/src/utils/versaoApp';
import { GERACAO_WEB, geracaoDoHtml, webPrecisaRecarregar } from '@/src/utils/versaoWeb';

export type Obrigatoria = { tipo: 'web' } | { tipo: 'android'; versao: string; url: string };

/**
 * A versão aberta ficou abaixo da mínima? Android: `versao_codigo_minima` no Remote Config. Web: a geração publicada
 * no index.html. Confere ao abrir e ao voltar o foco; sem resposta, não trava. Plano: se-controle-workspace,
 * docs/planos/versao-minima.md.
 */
export function useAtualizacaoObrigatoria(): Obrigatoria | null {
  const [obrigatoria, setObrigatoria] = useState<Obrigatoria | null>(null);

  useEffect(() => {
    let ativo = true;
    if (Platform.OS === 'web') {
      if (typeof document === 'undefined') return;
      const conferir = () => {
        if (document.visibilityState === 'hidden') return;
        fetch('/', { cache: 'no-store' })
          .then((r) => (r.ok ? r.text() : ''))
          .then((html) => {
            if (ativo && webPrecisaRecarregar(GERACAO_WEB, geracaoDoHtml(html))) setObrigatoria({ tipo: 'web' });
          })
          .catch(() => {});
      };
      conferir();
      document.addEventListener('visibilitychange', conferir);
      return () => {
        ativo = false;
        document.removeEventListener('visibilitychange', conferir);
      };
    }
    if (Platform.OS !== 'android') return;
    const instalada = Constants.expoConfig?.android?.versionCode;
    const conferir = () => {
      lerVersaoPublicada()
        .then((publicada) => {
          if (!ativo) return;
          setObrigatoria(publicada && atualizacaoObrigatoria(instalada, publicada)
            ? { tipo: 'android', versao: publicada.versao, url: publicada.url }
            : null);
        })
        .catch(() => {});
    };
    conferir();
    const ouvinte = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') conferir();
    });
    return () => {
      ativo = false;
      ouvinte.remove();
    };
  }, []);

  return obrigatoria;
}
