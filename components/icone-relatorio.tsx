import { StyleSheet, View } from 'react-native';

export function IconeRelatorio({ cor }: { cor: string }) {
  return (
    <View style={styles.caixa}>
      <View style={[styles.folha, { borderColor: cor }]}>
        <View style={[styles.linha, { backgroundColor: cor }]} />
        <View style={[styles.linha, { backgroundColor: cor }]} />
        <View style={[styles.linhaCurta, { backgroundColor: cor }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  caixa: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  folha: {
    width: 15,
    height: 18,
    borderWidth: 1.5,
    borderRadius: 2,
    paddingHorizontal: 2,
    paddingTop: 3,
    gap: 2,
  },
  linha: {
    height: 1.5,
    borderRadius: 1,
  },
  linhaCurta: {
    width: '65%',
    height: 1.5,
    borderRadius: 1,
  },
});
