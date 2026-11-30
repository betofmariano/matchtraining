import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { APP_VERSION } from '@/constants/app-version';
import { colors, radius } from '@/constants/theme';
import type { RemoteVersion } from '@/types/version';

type AppUpdateModalProps = {
  visible: boolean;
  remoteVersion: RemoteVersion | null;
  isUpdating?: boolean;
  updateErrorMessage?: string | null;
  onUpdate: () => void;
  onDismiss?: () => void;
};

export function AppUpdateModal({
  visible,
  remoteVersion,
  isUpdating = false,
  updateErrorMessage = null,
  onUpdate,
  onDismiss,
}: AppUpdateModalProps) {
  const mandatory = remoteVersion?.mandatory === true;
  const message = remoteVersion?.message?.trim();

  function handleRequestClose() {
    if (mandatory || isUpdating) {
      return;
    }

    onDismiss?.();
  }

  if (!remoteVersion) {
    return null;
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleRequestClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>Nova versão disponível</Text>
          <Text style={styles.message}>Existe uma nova versão do MatchTraining disponível.</Text>
          <Text style={styles.versionLine}>
            Versão atual:{'\n'}
            {APP_VERSION}
          </Text>
          <Text style={styles.versionLine}>
            Nova versão:{'\n'}
            {remoteVersion.version}
          </Text>
          {message ? <Text style={styles.customMessage}>{message}</Text> : null}
          {updateErrorMessage ? <Text style={styles.errorMessage}>{updateErrorMessage}</Text> : null}
          <View style={styles.actions}>
            {!mandatory ? (
              <Pressable
                accessibilityRole="button"
                style={[styles.button, styles.secondaryButton]}
                onPress={onDismiss}
                disabled={isUpdating}
              >
                <Text style={styles.secondaryButtonText}>Lembrar depois</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              style={[styles.button, styles.primaryButton, isUpdating && styles.buttonDisabled]}
              onPress={onUpdate}
              disabled={isUpdating}
            >
              {isUpdating ? (
                <ActivityIndicator size="small" color={colors.surface} />
              ) : (
                <Text style={styles.primaryButtonText}>Atualizar agora</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 10,
  },
  message: {
    fontSize: 15,
    color: colors.text,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 16,
  },
  versionLine: {
    fontSize: 14,
    color: colors.text,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 10,
  },
  customMessage: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 4,
    marginBottom: 16,
  },
  errorMessage: {
    fontSize: 14,
    color: colors.danger,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  button: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    backgroundColor: colors.primary,
  },
  secondaryButton: {
    backgroundColor: colors.primarySoft,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.surface,
  },
  secondaryButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
});
