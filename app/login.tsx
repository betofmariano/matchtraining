import { useLocalSearchParams, useRouter } from 'expo-router';
import { createElement, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppVersionLabel } from '@/components/app-version-label';
import { FaixaCabecalho } from '@/components/cabecalho-usuario';
import { ActionButton } from '@/components/form';
import { colors, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';

function EnvelopeIcon() {
  return createElement(
    'svg',
    { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none' },
    createElement('rect', {
      x: 3,
      y: 6,
      width: 18,
      height: 12,
      rx: 2,
      stroke: colors.textMuted,
      strokeWidth: 1.6,
    }),
    createElement('path', {
      d: 'M4 7l8 6 8-6',
      stroke: colors.textMuted,
      strokeWidth: 1.6,
      strokeLinejoin: 'round',
    }),
  );
}

function LockIcon() {
  return createElement(
    'svg',
    { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none' },
    createElement('rect', {
      x: 6,
      y: 11,
      width: 12,
      height: 9,
      rx: 2,
      stroke: colors.textMuted,
      strokeWidth: 1.6,
    }),
    createElement('path', {
      d: 'M8 11V8a4 4 0 0 1 8 0v3',
      stroke: colors.textMuted,
      strokeWidth: 1.6,
    }),
  );
}

export default function LoginScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ conta?: string | string[] }>();
  const contaCriada = (Array.isArray(params.conta) ? params.conta[0] : params.conta) === 'criada';
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [foco, setFoco] = useState<'email' | 'senha' | null>(null);

  async function entrar() {
    if (enviando) {
      return;
    }

    const emailLimpo = email.trim();

    if (!emailLimpo || !emailLimpo.includes('@') || !senha) {
      setErro('Informe o e-mail e a senha.');
      return;
    }

    setEnviando(true);
    setErro(null);

    try {
      await signIn(emailLimpo, senha);
      router.replace('/');
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <View style={styles.tela}>
    <FaixaCabecalho />
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.card}>
        <Text style={styles.title}>Entrar como gestor</Text>
        {contaCriada ? (
          <Text style={styles.sucesso}>Conta criada. Entre com o e-mail e a senha para acessar.</Text>
        ) : null}

        <Text style={styles.label}>Email</Text>
        <View style={[styles.fieldRow, foco === 'email' && styles.fieldFocus]}>
          <View style={styles.iconBox}>
            <EnvelopeIcon />
          </View>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Seu email"
            placeholderTextColor={colors.placeholder}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            onFocus={() => setFoco('email')}
            onBlur={() => setFoco(null)}
            style={styles.input}
          />
        </View>

        <Text style={styles.label}>Senha</Text>
        <View style={[styles.fieldRow, foco === 'senha' && styles.fieldFocus]}>
          <View style={styles.iconBox}>
            <LockIcon />
          </View>
          <TextInput
            value={senha}
            onChangeText={setSenha}
            placeholder="Sua senha"
            placeholderTextColor={colors.placeholder}
            secureTextEntry
            onFocus={() => setFoco('senha')}
            onBlur={() => setFoco(null)}
            style={styles.input}
            onSubmitEditing={() => void entrar()}
          />
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => setErro('A recuperação de senha por e-mail ainda não está disponível.')}
        >
          <Text style={styles.forgot}>Esqueceu a senha?</Text>
        </Pressable>

        {erro ? <Text style={styles.erro}>{erro}</Text> : null}

        <View style={styles.actions}>
          <ActionButton label="Voltar" tone="outline" onPress={() => router.back()} style={styles.action} />
          <ActionButton
            label={enviando ? 'Entrando...' : 'Entrar'}
            disabled={enviando}
            onPress={() => void entrar()}
            style={styles.action}
          />
        </View>
        <AppVersionLabel centered />
      </View>
    </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: colors.page,
  },
  screen: {
    flex: 1,
    backgroundColor: colors.page,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    borderRadius: radius.lg,
    paddingHorizontal: 24,
    paddingVertical: 24,
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 10,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginTop: 6,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: radius.md,
  },
  fieldFocus: {
    backgroundColor: colors.primarySoft,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    height: 44,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    fontSize: 16,
    color: colors.text,
  },
  forgot: {
    marginTop: 14,
    marginBottom: 8,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
  },
  erro: {
    color: colors.dangerText,
    fontSize: 14,
    textAlign: 'center',
  },
  sucesso: {
    color: colors.successText,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 8,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  action: {
    flex: 1,
  },
});
