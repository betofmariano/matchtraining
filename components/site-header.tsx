import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { AppVersionLabel } from '@/components/app-version-label';
import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { colors, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';

const logo = require('@/assets/logo.png');

const MENU_GESTOR = [
  'Cadastro de Locais',
  'Cadastro de Eventos',
  'Lista de Eventos',
  'Administração',
  'Deslogar',
];

const ITENS_ADMINISTRADOR = new Set([
  'Cadastro de Locais',
  'Cadastro de Eventos',
  'Lista de Eventos',
  'Administração',
]);

export function SiteHeader() {
  const router = useRouter();
  const { height } = useWindowDimensions();
  const { user, signOut } = useAuth();
  const [aberto, setAberto] = useState(false);
  const itens = user
    ? MENU_GESTOR.filter((item) => user.administrador || !ITENS_ADMINISTRADOR.has(item))
    : ['Acesso Gestor'];

  function irParaInicio() {
    setAberto(false);
    router.replace('/');
  }

  function escolherItem(item: string) {
    setAberto(false);

    if (item === 'Acesso Gestor') {
      router.push('/login');
      return;
    }

    if (item === 'Deslogar') {
      signOut();
      router.push('/');
    }
  }

  return (
    <View style={styles.root} pointerEvents="box-none">
      <View style={styles.bar}>
        <View style={styles.ladoEsquerdo}>
          <Pressable accessibilityRole="link" accessibilityLabel="Match Training" onPress={irParaInicio}>
            <Image source={logo} style={styles.logo} resizeMode="contain" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={aberto ? 'Fechar menu' : 'Abrir menu'}
            onPress={() => setAberto((atual) => !atual)}
            style={styles.menuButton}
          >
            <View style={styles.menuLine} />
            <View style={styles.menuLine} />
            <View style={styles.menuLine} />
          </Pressable>
        </View>
        <CabecalhoUsuario empurrar={false} mostrarVoltar={false} />
      </View>

      {aberto ? (
        <View style={[styles.menuLayer, { height: height - 65 }]} pointerEvents="box-none">
          <Pressable accessibilityLabel="Fechar menu" style={styles.backdrop} onPress={() => setAberto(false)} />
          <View style={styles.panel}>
            {itens.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="button"
                style={({ hovered, pressed }) => [
                  styles.item,
                  (hovered || pressed) && styles.itemHover,
                ]}
                onPress={() => escolherItem(item)}
              >
                <Text style={styles.itemText}>{item}</Text>
              </Pressable>
            ))}
            <View style={styles.versao}>
              <AppVersionLabel />
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  bar: {
    width: '100%',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  ladoEsquerdo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logo: {
    width: 56,
    height: 56,
  },
  menuButton: {
    width: 36,
    height: 36,
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  menuLine: {
    width: 22,
    height: 2,
    backgroundColor: colors.surface,
  },
  menuLayer: {
    position: 'absolute',
    top: 65,
    left: 0,
    right: 0,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  panel: {
    width: 248,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    alignSelf: 'flex-start',
    overflow: 'hidden',
  },
  item: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  itemHover: {
    backgroundColor: colors.primarySoft,
  },
  itemText: {
    color: colors.text,
    fontSize: 18,
  },
  versao: {
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
});
