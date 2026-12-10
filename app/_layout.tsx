import { useEffect } from 'react';
import { Stack } from 'expo-router';
import Head from 'expo-router/head';
import * as SplashScreen from 'expo-splash-screen';

import { AuthProvider, useAuth } from '@/src/context/AuthContext';
import { OnboardingProvider, useOnboarding } from '@/src/context/OnboardingContext';
import { MoedasProvider } from '@/src/context/MoedasContext';
import { AtualizacaoObrigatoria } from '@/src/components/ui/AtualizacaoObrigatoria';
import { useAtualizacaoObrigatoria } from '@/src/hooks/useAtualizacaoObrigatoria';

SplashScreen.preventAutoHideAsync();

function AppInitializer() {
  const { initializing } = useAuth();
  const { initialized } = useOnboarding();
  // abaixo da versão mínima, nem o login abre
  const obrigatoria = useAtualizacaoObrigatoria();

  const ready = !initializing && initialized;

  useEffect(() => {
    if (ready) {
      void SplashScreen.hideAsync();
    }
  }, [ready]);

  if (!ready) {
    return null;
  }

  if (obrigatoria) {
    return <AtualizacaoObrigatoria obrigatoria={obrigatoria} />;
  }

  return (
    <>
      <Head>
        <title>Tenência</title>
      </Head>

      <Stack>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(app)" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <OnboardingProvider>
        <MoedasProvider>
          <AppInitializer />
        </MoedasProvider>
      </OnboardingProvider>
    </AuthProvider>
  );
}
