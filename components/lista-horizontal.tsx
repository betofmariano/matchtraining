import { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

type ListaHorizontalProps = {
  children: ReactNode;
  larguraMinima?: number;
  preencher?: boolean;
};

export function ListaHorizontal({ children, larguraMinima = 1200, preencher = true }: ListaHorizontalProps) {
  const { width } = useWindowDimensions();
  const precisaRolar = width < larguraMinima;
  const larguraVisivel = Math.max(280, width - 40);

  if (!precisaRolar) {
    return <View style={preencher ? styles.cheia : styles.solta}>{children}</View>;
  }

  return (
    <ScrollView
      horizontal
      style={preencher ? styles.rolagem : [styles.rolagemSolta, { width: larguraVisivel }]}
      contentContainerStyle={preencher ? styles.conteudo : undefined}
      showsHorizontalScrollIndicator
      nestedScrollEnabled
    >
      <View style={[preencher ? styles.miolo : undefined, { width: larguraMinima }]}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cheia: {
    flex: 1,
    alignSelf: 'stretch',
    minWidth: 0,
  },
  solta: {
    alignSelf: 'stretch',
  },
  rolagem: {
    flex: 1,
    alignSelf: 'stretch',
    minWidth: 0,
  },
  rolagemSolta: {
    alignSelf: 'stretch',
    width: '100%',
  },
  conteudo: {
    flexGrow: 1,
  },
  miolo: {
    flexGrow: 1,
  },
});
