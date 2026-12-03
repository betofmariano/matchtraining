import { useRouter } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { colors, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useGestorEsporte } from '@/hooks/use-gestor-esporte';

const LARGURA_CELULAR = 900;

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
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const { pronto, somenteEsporte, gestor } = useGestorEsporte(eventosId);
  const mostrarGestao = Boolean(user && pronto && !somenteEsporte);
  const celular = width < LARGURA_CELULAR;
  const exibirHome = !(celular && Boolean(user) && (!pronto || gestor));

  function irEvento() {
    router.push({ pathname: '/evento/[eventosId]', params: { eventosId: String(eventosId) } });
  }

  return (
    <View style={styles.barra}>
      <Pressable accessibilityRole="link" accessibilityLabel="Ir para o evento" onPress={irEvento}>
        {logoUrl ? <Image source={{ uri: logoUrl }} style={styles.logo} resizeMode="contain" /> : <View style={styles.logo} />}
      </Pressable>
      <View style={styles.acoes}>
        {exibirHome ? (
          <Pressable accessibilityRole="button" style={styles.pill} onPress={irEvento}>
            <Text style={styles.pillTexto}>Home</Text>
          </Pressable>
        ) : null}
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
    paddingHorizontal: 8,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  logo: {
    width: 44,
    height: 44,
  },
  acoes: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'nowrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
  },
  pill: {
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pillTexto: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
