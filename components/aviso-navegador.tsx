import Feather from '@expo/vector-icons/Feather';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { InstalarAplicativoModal } from '@/components/instalar-aplicativo-modal';
import { colors, radius } from '@/constants/theme';
import { usePwaInstall } from '@/hooks/use-pwa-install';
import { instalacaoFoiRecusada, recusarInstalacao } from '@/utils/instalacao-recusada';

export function AvisoNavegador() {
  const { mostrarEntrada } = usePwaInstall();
  const [visivel, setVisivel] = useState(false);
  const [instalarAberto, setInstalarAberto] = useState(false);
  const mostrado = useRef(false);

  useEffect(() => {
    if (mostrado.current || !mostrarEntrada || instalacaoFoiRecusada()) {
      return;
    }
    mostrado.current = true;
    setVisivel(true);
  }, [mostrarEntrada]);

  function fechar() {
    setVisivel(false);
  }

  function naoQueroInstalar() {
    recusarInstalacao();
    setVisivel(false);
  }

  function instalar() {
    setVisivel(false);
    setInstalarAberto(true);
  }

  return (
    <>
      <Modal visible={visivel} transparent animationType="fade" onRequestClose={fechar}>
        <Pressable style={styles.overlay} onPress={fechar}>
          <Pressable style={styles.card} onPress={(event) => event.stopPropagation()}>
            <View style={styles.textos}>
              <Text style={styles.texto}>
                Abra o MatchTraining pelo ícone instalado no celular e não pelo navegador.
              </Text>
              <Text style={styles.texto}>
                Se preferir continuar pelo navegador, toque em Não quero instalar.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Instalar no celular"
              onPress={instalar}
              style={({ pressed }) => [styles.botao, pressed && styles.botaoPressionado]}
            >
              <Feather name="smartphone" size={22} color={colors.surface} />
              <Text style={styles.botaoTexto}>Instalar no celular</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Não quero instalar"
              onPress={naoQueroInstalar}
              style={styles.recusar}
            >
              <Text style={styles.recusarTexto}>Não quero instalar</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
      <InstalarAplicativoModal visible={instalarAberto} onClose={() => setInstalarAberto(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  card: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 20,
    gap: 18,
  },
  textos: {
    gap: 14,
  },
  texto: {
    color: colors.text,
    fontSize: 22,
    lineHeight: 32,
    fontWeight: '700',
  },
  botao: {
    minHeight: 60,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 22,
  },
  botaoPressionado: {
    backgroundColor: colors.primaryHover,
  },
  botaoTexto: {
    color: colors.surface,
    fontSize: 18,
    fontWeight: '700',
  },
  recusar: {
    alignSelf: 'center',
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  recusarTexto: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
