import { useRouter } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { colors, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useGestorEsporte } from '@/hooks/use-gestor-esporte';

export function BarraProfessor({
  logoUrl,
  eventosId,
  mostrarModalidades,
}: {
  logoUrl?: string;
  eventosId: number;
  mostrarModalidades?: boolean;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { pronto, somenteEsporte } = useGestorEsporte(eventosId);
  const mostrarGestao = Boolean(user && pronto && !somenteEsporte);

  function irEvento() {
    router.push({ pathname: '/evento/[eventosId]', params: { eventosId: String(eventosId) } });
  }

  return (
    <View style={styles.barra}>
      <Pressable accessibilityRole="link" accessibilityLabel="Ir para o evento" onPress={irEvento}>
        {logoUrl ? <Image source={{ uri: logoUrl }} style={styles.logo} resizeMode="contain" /> : <View style={styles.logo} />}
      </Pressable>
      <View style={styles.acoes}>
        <Pressable accessibilityRole="button" style={styles.pill} onPress={irEvento}>
          <Text style={styles.pillTexto}>Home</Text>
        </Pressable>
        {mostrarModalidades ? (
          <Pressable
            accessibilityRole="button"
            style={styles.pill}
            onPress={() =>
              router.push({ pathname: '/modalidades/[eventosId]', params: { eventosId: String(eventosId) } })
            }
          >
            <Text style={styles.pillTexto}>Modalidades</Text>
          </Pressable>
        ) : null}
        {mostrarGestao ? (
          <Pressable
            accessibilityRole="button"
            style={styles.pill}
            onPress={() => router.push({ pathname: '/gestao/[eventosId]', params: { eventosId: String(eventosId) } })}
          >
            <Text style={styles.pillTexto}>Gestão</Text>
          </Pressable>
        ) : null}
      </View>
      <CabecalhoUsuario empurrar={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  barra: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 2,
    borderBottomColor: '#E89520',
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  logo: {
    width: 52,
    height: 52,
  },
  acoes: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 18,
  },
  pill: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  pillTexto: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
});
