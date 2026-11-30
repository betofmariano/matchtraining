import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { termoDoEvento } from '@/constants/termo-participacao';
import { colors, radius } from '@/constants/theme';
import type { Evento } from '@/types/matricula';

type TermoParticipacaoModalProps = {
  visivel: boolean;
  evento: Evento;
  onFechar: () => void;
};

export function TermoParticipacaoModal({ visivel, evento, onFechar }: TermoParticipacaoModalProps) {
  const { height } = useWindowDimensions();
  const termo = termoDoEvento(evento);
  const alturaCorpo = Math.max(96, height - 32 - 96);

  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={onFechar}>
      <View style={styles.fundo}>
        <View style={styles.cartao} accessibilityViewIsModal>
          <ScrollView
            style={[styles.corpo, { maxHeight: alturaCorpo }]}
            contentContainerStyle={styles.corpoConteudo}
            showsVerticalScrollIndicator
          >
            <Text style={styles.titulo}>{termo.titulo}</Text>
            {termo.subtitulo ? <Text style={styles.subtitulo}>{termo.subtitulo}</Text> : null}
            {termo.secoes.length === 0 ? (
              <Text style={styles.texto}>Este evento ainda não publicou um termo de participação.</Text>
            ) : (
              termo.secoes.map((secao) => (
                <View key={secao.titulo || secao.texto} style={styles.secao}>
                  {secao.titulo ? <Text style={styles.secaoTitulo}>{secao.titulo}</Text> : null}
                  <Text style={styles.texto}>{secao.texto}</Text>
                </View>
              ))
            )}
          </ScrollView>
          <View style={styles.rodape}>
            <BotaoFechar onPress={onFechar} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function BotaoFechar({ onPress }: { onPress: () => void }) {
  const ref = useRef<View>(null);
  const [focado, setFocado] = useState(false);

  useEffect(() => {
    const node = ref.current as unknown as HTMLElement | null;

    if (!node || typeof node.addEventListener !== 'function') {
      return;
    }

    const marcar = () => setFocado(true);
    const limpar = () => setFocado(false);
    node.addEventListener('focus', marcar);
    node.addEventListener('blur', limpar);

    return () => {
      node.removeEventListener('focus', marcar);
      node.removeEventListener('blur', limpar);
    };
  }, []);

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel="Fechar"
      onPress={onPress}
      style={({ hovered, pressed }) => [
        styles.fechar,
        (hovered || pressed) && styles.fecharHover,
        focado && styles.fecharFoco,
      ]}
    >
      <Text style={styles.fecharTexto}>Fechar</Text>
    </Pressable>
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
    overflow: 'hidden',
  },
  corpo: {
    flexGrow: 0,
    flexShrink: 1,
  },
  corpoConteudo: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    alignItems: 'flex-start',
  },
  titulo: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 28,
    textAlign: 'left',
  },
  subtitulo: {
    marginTop: 4,
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'left',
  },
  secao: {
    marginTop: 20,
    alignSelf: 'stretch',
    gap: 4,
  },
  secaoTitulo: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 24,
    textAlign: 'left',
  },
  texto: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 24,
    textAlign: 'left',
  },
  rodape: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 20,
    paddingVertical: 16,
    alignItems: 'center',
  },
  fechar: {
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
  fecharFoco: {
    borderWidth: 2,
    boxShadow: `0 0 0 3px ${colors.primary}`,
  },
  fecharTexto: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
});
