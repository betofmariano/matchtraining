import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { colors, radius } from '@/constants/theme';
import { getSafeMessage } from '@/services/api';
import { maskTelefone, telefoneLimpoValido, toTelefoneLimpo } from '@/utils/phone';

type ConvidarGestorModalProps = {
  visible: boolean;
  onClose: () => void;
  onInvite: (telefoneLimpo: string) => void | Promise<void>;
};

export function ConvidarGestorModal({ visible, onClose, onInvite }: ConvidarGestorModalProps) {
  const [telefone, setTelefone] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!visible) {
      return;
    }

    setTelefone('');
    setErro(null);
    setEnviando(false);
  }, [visible]);

  async function convidar() {
    if (enviando) {
      return;
    }

    const telefoneLimpo = toTelefoneLimpo(telefone);
    const celular = telefoneLimpo.length === 11 && telefoneLimpo[2] === '9';

    if (!telefoneLimpoValido(telefone) || !celular) {
      setErro('Informe o WhatsApp com DDD e o 9, no formato (99) 99999-9999.');
      return;
    }

    setErro(null);
    setEnviando(true);

    try {
      await onInvite(telefoneLimpo);
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.fundo} onPress={onClose} accessibilityLabel="Fechar convite" />
        <View style={styles.card}>
          <Text style={styles.title}>Convidar Gestor</Text>
          <Text style={styles.subtitle}>
            O convite é enviado pelo WhatsApp com o link do cadastro. A pessoa cai direto na página de criar conta.
          </Text>

          <Text style={styles.label}>Telefone / WhatsApp</Text>
          <TextInput
            value={telefone}
            onChangeText={(value) => {
              setTelefone(maskTelefone(value));
              setErro(null);
            }}
            keyboardType="phone-pad"
            placeholder="(99) 99999-9999"
            placeholderTextColor={colors.placeholder}
            style={styles.input}
            editable={!enviando}
            autoFocus
          />

          {erro ? <Text style={styles.erro}>{erro}</Text> : null}

          <Pressable
            accessibilityRole="button"
            style={({ hovered, pressed }) => [styles.botao, (hovered || pressed) && styles.botaoHover]}
            disabled={enviando}
            onPress={() => void convidar()}
          >
            <Text style={styles.botaoTexto}>{enviando ? 'Gerando convite...' : 'Convidar pelo WhatsApp'}</Text>
          </Pressable>

          <Pressable accessibilityRole="button" onPress={onClose} style={styles.cancelar}>
            <Text style={styles.cancelarTexto}>Cancelar</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  fundo: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 22,
    paddingVertical: 24,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 18,
  },
  label: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
    minHeight: 44,
    paddingHorizontal: 14,
  },
  erro: {
    color: colors.dangerText,
    fontSize: 13,
    marginTop: 10,
  },
  botao: {
    marginTop: 18,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoHover: {
    backgroundColor: colors.primaryHover,
  },
  botaoTexto: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  cancelar: {
    marginTop: 14,
    alignItems: 'center',
    paddingVertical: 6,
  },
  cancelarTexto: {
    color: colors.textMuted,
    fontSize: 14,
    textDecorationLine: 'underline',
  },
});
