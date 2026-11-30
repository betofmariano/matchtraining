import { Slot, useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { colors } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useGestorEsporte } from '@/hooks/use-gestor-esporte';

export default function GestaoLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useGlobalSearchParams<{ eventosId?: string | string[] }>();
  const bruto = Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId;
  const doCaminho = pathname.match(/(\d+)\/?$/)?.[1];
  const eventosId = Number(bruto || doCaminho);
  const { user, ready } = useAuth();
  const { pronto, somenteEsporte } = useGestorEsporte(eventosId);

  useEffect(() => {
    if (ready && user && pronto && somenteEsporte && eventosId > 0) {
      router.replace({ pathname: '/evento/[eventosId]', params: { eventosId: String(eventosId) } });
    }
  }, [eventosId, pronto, ready, router, somenteEsporte, user]);

  if (user && (!pronto || somenteEsporte)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.page }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return <Slot />;
}
