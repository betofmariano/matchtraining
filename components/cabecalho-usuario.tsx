import Feather from '@expo/vector-icons/Feather';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';

function iniciais(nome: string, email: string): string {
  const base = nome.trim() || email.split('@')[0] || '';
  const partes = base.split(/[\s._-]+/).filter(Boolean);

  if (partes.length === 0) {
    return '?';
  }

  if (partes.length === 1) {
    return partes[0].slice(0, 2).toUpperCase();
  }

  return `${partes[0][0] ?? ''}${partes[1][0] ?? ''}`.toUpperCase();
}

export function CabecalhoUsuario({
  onVoltar,
  empurrar = true,
}: {
  onVoltar?: () => void;
  empurrar?: boolean;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const [fotoFalhou, setFotoFalhou] = useState(false);

  useEffect(() => {
    setFotoFalhou(false);
  }, [user?.fotoUrl]);

  function voltar() {
    if (onVoltar) {
      onVoltar();
      return;
    }

    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/');
  }

  return (
    <View style={[styles.grupo, empurrar && styles.empurrar]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Voltar"
        onPress={voltar}
        style={({ hovered, pressed }) => [styles.voltar, (hovered || pressed) && styles.voltarHover]}
      >
        <Feather name="arrow-left" size={22} color={colors.primary} />
      </Pressable>
      {user ? (
        <View
          accessibilityRole="image"
          accessibilityLabel={user.nome ? `Foto de ${user.nome}` : 'Foto do gestor'}
          style={styles.avatar}
        >
          {user.fotoUrl && !fotoFalhou ? (
            <Image
              source={{ uri: user.fotoUrl }}
              style={styles.avatarImagem}
              onError={() => setFotoFalhou(true)}
            />
          ) : (
            <Text style={styles.avatarTexto}>{iniciais(user.nome, user.email)}</Text>
          )}
        </View>
      ) : (
        <View style={styles.vazio} />
      )}
    </View>
  );
}

export function FaixaCabecalho({ onVoltar }: { onVoltar?: () => void }) {
  return (
    <View style={styles.faixa}>
      <CabecalhoUsuario onVoltar={onVoltar} empurrar={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  grupo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  empurrar: {
    marginLeft: 'auto',
  },
  faixa: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 2,
    borderBottomColor: '#E89520',
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  voltar: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voltarHover: {
    opacity: 0.7,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.border,
  },
  avatarImagem: {
    width: 44,
    height: 44,
  },
  avatarTexto: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  vazio: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
});
