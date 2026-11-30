import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/constants/theme';

const AVISO = [
  {
    titulo: 'Aulas da escolinha',
    texto:
      'Você receberá uma mensagem do MatchTraining pelo WhatsApp assim que sua inscrição for aprovada.',
  },
  {
    titulo: 'Turmas de treinamento',
    texto: 'Somente as inscrições de atletas selecionados pelos treinadores serão aprovadas.',
  },
] as const;

type MensagemEventoModalProps = {
  visivel: boolean;
  onFechar: () => void;
};

export function MensagemEventoModal({ visivel, onFechar }: MensagemEventoModalProps) {
  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={onFechar}>
      <Pressable style={styles.fundo} onPress={onFechar}>
        <Pressable
          style={styles.cartao}
          accessibilityViewIsModal
          onPress={(event) => event.stopPropagation()}
        >
          <View style={styles.textos}>
            {AVISO.map((item) => (
              <View key={item.titulo} style={styles.bloco}>
                <Text style={styles.titulo}>{item.titulo}</Text>
                <Text style={styles.texto}>{item.texto}</Text>
              </View>
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fechar"
            onPress={onFechar}
            style={({ hovered, pressed }) => [styles.fechar, (hovered || pressed) && styles.fecharHover]}
          >
            <Text style={styles.fecharTexto}>Fechar</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  cartao: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
    gap: 20,
  },
  textos: {
    gap: 18,
  },
  bloco: {
    gap: 4,
  },
  titulo: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
    textAlign: 'left',
  },
  texto: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 24,
    textAlign: 'left',
  },
  fechar: {
    alignSelf: 'center',
    minWidth: 120,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 22,
    paddingVertical: 10,
    alignItems: 'center',
  },
  fecharHover: {
    backgroundColor: colors.primarySoft,
  },
  fecharTexto: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
});
