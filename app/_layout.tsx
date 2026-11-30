import { Stack, usePathname } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';

import { AppVersionChecker } from '@/components/app-version-checker';
import { colors } from '@/constants/theme';
import { AuthProvider } from '@/contexts/auth-context';
import { PwaInstallCapture } from '@/hooks/use-pwa-install';
import { limparAvisoRetorno } from '@/utils/aviso-retorno';

export default function RootLayout() {
  const pathname = usePathname();

  useEffect(() => {
    const permaneceNoFluxo = /\/(?:matricula|evento)\/\d+/.test(pathname);

    if (!permaneceNoFluxo) {
      limparAvisoRetorno();
    }
  }, [pathname]);

  return (
    <AuthProvider>
      <Head>
        <title>MatchTraining | Gestão de escolinhas e treinamentos</title>
      </Head>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { flex: 1, backgroundColor: colors.page },
        }}
      />
      <PwaInstallCapture />
      <AppVersionChecker />
    </AuthProvider>
  );
}
