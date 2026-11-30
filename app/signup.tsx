import { useLocalSearchParams, useRouter } from 'expo-router';
import { createElement, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { FaixaCabecalho } from '@/components/cabecalho-usuario';
import { colors, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import { validarConvite } from '@/services/convites';
import { lerSessaoConvite, limparSessaoConvite, salvarSessaoConvite } from '@/utils/convite';
import { formatNome } from '@/utils/nome';
import { maskTelefone, toTelefoneLimpo } from '@/utils/phone';

function resolveParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return typeof value[0] === 'string' ? value[0] : '';
  }

  return typeof value === 'string' ? value : '';
}

const TIPOS_DIGITADOS = new Set([
  'insertText',
  'insertFromPaste',
  'insertFromDrop',
  'insertCompositionText',
  'deleteContentBackward',
  'deleteContentForward',
  'deleteByCut',
  'deleteByDrag',
  'insertLineBreak',
  'historyUndo',
  'historyRedo',
]);

function textoDigitado(event: { nativeEvent: { inputType?: string } }, focado: boolean): boolean {
  const tipo = event.nativeEvent.inputType;

  if (tipo === 'insertReplacementText' || tipo === 'insertFromAutofill') {
    return false;
  }

  if (tipo && TIPOS_DIGITADOS.has(tipo)) {
    return true;
  }

  return focado;
}

function limparPreenchimento(ref: { current: unknown }, definir: (valor: string) => void) {
  const node = ref.current as { value?: string } | null;

  if (Platform.OS === 'web' && node && typeof node.value === 'string') {
    node.value = '';
  }

  definir('');
}

function Icone({ children }: { children: ReactNode }) {
  return <View style={styles.iconBox}>{children}</View>;
}

function IconeUsuario() {
  return createElement(
    'svg',
    { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none' },
    createElement('circle', { cx: 12, cy: 8, r: 3.2, stroke: colors.textMuted, strokeWidth: 1.6 }),
    createElement('path', {
      d: 'M5 19c1.4-3 3.8-4.5 7-4.5S17.6 16 19 19',
      stroke: colors.textMuted,
      strokeWidth: 1.6,
      strokeLinecap: 'round',
    }),
  );
}

function IconeEmail() {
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

function IconeTelefone() {
  return createElement(
    'svg',
    { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none' },
    createElement('path', {
      d: 'M8 3h3l1.5 4-2 1.5a12 12 0 0 0 5 5L17 12l4 1.5V17a2 2 0 0 1-2 2A15 15 0 0 1 5 6a2 2 0 0 1 2-2Z',
      stroke: colors.textMuted,
      strokeWidth: 1.6,
      strokeLinejoin: 'round',
    }),
  );
}

function IconeCadeado() {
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

export default function SignupScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    telefone?: string | string[];
    token?: string | string[];
    convite?: string | string[];
  }>();
  const { signUp } = useAuth();
  const tokenParam = resolveParam(params.token);
  const conviteParam = resolveParam(params.convite);
  const telefoneParam = resolveParam(params.telefone);
  const arquivoRef = useRef<HTMLInputElement | null>(null);
  const validacaoIniciada = useRef(false);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const senhaRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmaRef = useRef<ComponentRef<typeof TextInput>>(null);
  const campoFocado = useRef<string | null>(null);
  const tecladoAtivo = useRef(false);

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [telefoneTravado, setTelefoneTravado] = useState(false);
  const [senha, setSenha] = useState('');
  const [confirma, setConfirma] = useState('');
  const [foto, setFoto] = useState<string | null>(null);
  const [arquivoFoto, setArquivoFoto] = useState<File | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [foco, setFoco] = useState<string | null>(null);
  const [campoAberto, setCampoAberto] = useState<string | null>(null);
  const [conviteEstado, setConviteEstado] = useState<'validando' | 'pronto' | 'invalido'>('validando');

  useEffect(() => {
    const sessao = lerSessaoConvite();
    const telefoneSessao = toTelefoneLimpo(telefoneParam);

    if (conviteParam === '1' && sessao && sessao.telefone === telefoneSessao) {
      setTelefone(maskTelefone(telefoneSessao));
      setTelefoneTravado(true);
      setConviteEstado('pronto');
      return;
    }

    if (!tokenParam.trim()) {
      setConviteEstado('invalido');
      setErro('Cadastro disponível apenas com um convite válido.');
      return;
    }

    if (validacaoIniciada.current) {
      return;
    }

    validacaoIniciada.current = true;

    validarConvite(tokenParam)
      .then((convite) => {
        salvarSessaoConvite({ token: convite.token, telefone: convite.telefone });
        router.replace(`/signup?convite=1&telefone=${encodeURIComponent(convite.telefone)}`);
      })
      .catch((caught) => {
        setConviteEstado('invalido');
        setErro(getSafeMessage(caught));
      });
  }, [conviteParam, router, telefoneParam, tokenParam]);

  useEffect(() => {
    if (Platform.OS !== 'web' || conviteEstado !== 'pronto') {
      return;
    }

    const estiloId = 'matchtraining-autofill';

    if (!document.getElementById(estiloId)) {
      const estilo = document.createElement('style');
      estilo.id = estiloId;
      estilo.textContent =
        '@keyframes matchtraining-autofill{from{}to{}}input:-webkit-autofill{animation-name:matchtraining-autofill;animation-duration:0.01s}';
      document.head.appendChild(estilo);
    }

    const aoAnimar = (event: Event) => {
      const animacao = event as AnimationEvent;

      if (animacao.animationName !== 'matchtraining-autofill') {
        return;
      }

      const alvo = animacao.target;

      if (alvo === emailRef.current) {
        limparPreenchimento(emailRef, setEmail);
      } else if (alvo === senhaRef.current) {
        limparPreenchimento(senhaRef, setSenha);
      } else if (alvo === confirmaRef.current) {
        limparPreenchimento(confirmaRef, setConfirma);
      }
    };

    document.addEventListener('animationstart', aoAnimar, true);

    return () => {
      document.removeEventListener('animationstart', aoAnimar, true);
    };
  }, [conviteEstado]);

  function abrirCampo(ref: { current: unknown }, campo: string) {
    const node = ref.current as { readOnly?: boolean } | null;

    if (node) {
      node.readOnly = false;
    }

    campoFocado.current = campo;
    setCampoAberto(campo);
    setFoco(campo);
  }

  function escolherFoto(file: File | undefined) {
    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      setArquivoFoto(null);
      setFoto(null);
      setErro('Selecione uma imagem.');
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setArquivoFoto(null);
      setFoto(null);
      setErro('A foto precisa ter no máximo 8 MB.');
      return;
    }

    setErro(null);
    setArquivoFoto(file);

    const reader = new FileReader();
    reader.onload = () => {
      setFoto(typeof reader.result === 'string' ? reader.result : null);
    };
    reader.readAsDataURL(file);
  }

  async function criarConta() {
    if (enviando) {
      return;
    }

    const nomeLimpo = formatNome(nome);
    const emailLimpo = email.trim();
    const telefoneLimpo = toTelefoneLimpo(telefone);
    const celular = telefoneLimpo.length === 11 && telefoneLimpo[2] === '9';

    if (nomeLimpo.split(' ').length < 2) {
      setErro('Informe o nome e o sobrenome.');
      return;
    }

    if (!emailLimpo.includes('@') || !emailLimpo.includes('.')) {
      setErro('Informe um e-mail válido.');
      return;
    }

    if (!celular) {
      setErro('Informe o telefone com DDD e o 9.');
      return;
    }

    if (senha.length < 6) {
      setErro('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }

    if (senha !== confirma) {
      setErro('A confirmação da senha não confere.');
      return;
    }

    if (!arquivoFoto) {
      setErro('Insira sua foto.');
      return;
    }

    setEnviando(true);
    setErro(null);

    try {
      await signUp({
        nome: nomeLimpo,
        email: emailLimpo,
        telefone: telefoneLimpo,
        password: senha,
        foto: arquivoFoto,
      });
      limparSessaoConvite();
      router.replace('/login?conta=criada');
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setEnviando(false);
    }
  }

  if (conviteEstado === 'validando') {
    return (
      <View style={styles.tela}>
        <FaixaCabecalho />
        <View style={styles.estado}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.estadoTitulo}>Validando convite</Text>
          <Text style={styles.estadoTexto}>Abrindo o cadastro...</Text>
        </View>
      </View>
    );
  }

  if (conviteEstado === 'invalido') {
    return (
      <View style={styles.tela}>
        <FaixaCabecalho />
        <View style={styles.estado}>
        <Text style={styles.estadoTitulo}>Convite inválido</Text>
        <Text style={styles.erro}>{erro ?? 'Este convite é inválido ou já foi utilizado.'}</Text>
        <Pressable accessibilityRole="button" style={styles.botao} onPress={() => router.replace('/')}>
          <Text style={styles.botaoTexto}>Ir para o início</Text>
        </Pressable>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <FaixaCabecalho />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          {Platform.OS === 'web'
            ? createElement(
                'div',
                { 'aria-hidden': true, style: { position: 'absolute', width: 0, height: 0, overflow: 'hidden' } },
                createElement('input', {
                  type: 'text',
                  name: 'username',
                  autoComplete: 'username',
                  tabIndex: -1,
                }),
                createElement('input', {
                  type: 'password',
                  name: 'password',
                  autoComplete: 'current-password',
                  tabIndex: -1,
                }),
              )
            : null}
          <Text style={styles.title}>Criar uma conta de gestor</Text>

          <Text style={styles.label}>Nome (nome e sobrenome)</Text>
          <View style={[styles.fieldRow, foco === 'nome' && styles.fieldFocus]}>
            <Icone>
              <IconeUsuario />
            </Icone>
            <TextInput
              value={nome}
              onChangeText={(value) => {
                const espacoNoFim = /\s$/.test(value);
                const formatado = formatNome(value);
                setNome(espacoNoFim && formatado ? `${formatado} ` : formatado);
              }}
              placeholder="Digite seu nome"
              placeholderTextColor={colors.placeholder}
              autoCapitalize="words"
              onFocus={() => setFoco('nome')}
              onBlur={() => setFoco(null)}
              style={styles.input}
            />
          </View>

          <Text style={styles.label}>Email</Text>
          <View style={[styles.fieldRow, foco === 'email' && styles.fieldFocus]}>
            <Icone>
              <IconeEmail />
            </Icone>
            <TextInput
              ref={emailRef}
              value={email}
              onChange={(event) => {
                if (!textoDigitado(event, tecladoAtivo.current)) {
                  limparPreenchimento(emailRef, setEmail);
                  return;
                }

                setEmail(event.nativeEvent.text ?? '');
              }}
              placeholder="Seu email"
              placeholderTextColor={colors.placeholder}
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect={false}
              keyboardType="email-address"
              readOnly={Platform.OS === 'web' && campoAberto !== 'email'}
              onFocus={() => abrirCampo(emailRef, 'email')}
              onKeyPress={() => {
                tecladoAtivo.current = true;
              }}
              onBlur={() => {
                campoFocado.current = null;
                tecladoAtivo.current = false;
                setFoco(null);
              }}
              style={styles.input}
            />
          </View>

          <Text style={styles.label}>Telefone/Whatsapp (com DDD e 9)</Text>
          <View style={[styles.fieldRow, foco === 'telefone' && styles.fieldFocus]}>
            <Icone>
              <IconeTelefone />
            </Icone>
            <TextInput
              value={telefone}
              onChangeText={(value) => setTelefone(maskTelefone(value))}
              placeholder="Digite seu telefone"
              placeholderTextColor={colors.placeholder}
              autoComplete="off"
              keyboardType="phone-pad"
              editable={!telefoneTravado}
              onFocus={() => setFoco('telefone')}
              onBlur={() => setFoco(null)}
              style={[styles.input, telefoneTravado && styles.inputTravado]}
            />
          </View>

          <Text style={styles.label}>Digite sua Senha</Text>
          <View style={[styles.fieldRow, foco === 'senha' && styles.fieldFocus]}>
            <Icone>
              <IconeCadeado />
            </Icone>
            <TextInput
              ref={senhaRef}
              value={senha}
              onChange={(event) => {
                if (!textoDigitado(event, tecladoAtivo.current)) {
                  limparPreenchimento(senhaRef, setSenha);
                  return;
                }

                setSenha(event.nativeEvent.text ?? '');
              }}
              placeholder="Sua senha"
              placeholderTextColor={colors.placeholder}
              autoComplete="new-password"
              readOnly={Platform.OS === 'web' && campoAberto !== 'senha'}
              secureTextEntry
              onFocus={() => abrirCampo(senhaRef, 'senha')}
              onKeyPress={() => {
                tecladoAtivo.current = true;
              }}
              onBlur={() => {
                campoFocado.current = null;
                tecladoAtivo.current = false;
                setFoco(null);
              }}
              style={styles.input}
            />
          </View>

          <Text style={styles.label}>Confirme sua Senha</Text>
          <View style={[styles.fieldRow, foco === 'confirma' && styles.fieldFocus]}>
            <Icone>
              <IconeCadeado />
            </Icone>
            <TextInput
              ref={confirmaRef}
              value={confirma}
              onChange={(event) => {
                if (!textoDigitado(event, tecladoAtivo.current)) {
                  limparPreenchimento(confirmaRef, setConfirma);
                  return;
                }

                setConfirma(event.nativeEvent.text ?? '');
              }}
              placeholder="Sua senha"
              placeholderTextColor={colors.placeholder}
              autoComplete="new-password"
              readOnly={Platform.OS === 'web' && campoAberto !== 'confirma'}
              secureTextEntry
              onFocus={() => abrirCampo(confirmaRef, 'confirma')}
              onKeyPress={() => {
                tecladoAtivo.current = true;
              }}
              onBlur={() => {
                campoFocado.current = null;
                tecladoAtivo.current = false;
                setFoco(null);
              }}
              style={styles.input}
            />
          </View>

          <Text style={styles.label}>Insira sua foto</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clique para inserir sua foto"
            style={styles.foto}
            onPress={() => arquivoRef.current?.click()}
          >
            {foto ? (
              <Image source={{ uri: foto }} style={styles.fotoImagem} resizeMode="cover" />
            ) : (
              <Text style={styles.fotoTexto}>Clique para{'\n'}inserir sua foto</Text>
            )}
          </Pressable>
          {createElement('input', {
            ref: arquivoRef,
            type: 'file',
            accept: 'image/*',
            style: { display: 'none' },
            onChange: (event: { target: { files?: FileList | null; value: string } }) => {
              escolherFoto(event.target.files?.[0]);
              event.target.value = '';
            },
          })}

          {erro ? <Text style={styles.erro}>{erro}</Text> : null}

          <Pressable
            accessibilityRole="button"
            disabled={enviando}
            style={({ hovered, pressed }) => [
              styles.botao,
              (hovered || pressed) && styles.botaoHover,
              enviando && styles.botaoOff,
            ]}
            onPress={() => void criarConta()}
          >
            <Text style={styles.botaoTexto}>{enviando ? 'Criando conta...' : 'Criar conta'}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
  },
  estado: {
    flex: 1,
    backgroundColor: colors.page,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  estadoTitulo: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  estadoTexto: {
    color: colors.textMuted,
    fontSize: 16,
    textAlign: 'center',
  },
  inputTravado: {
    opacity: 0.75,
  },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 22,
    paddingVertical: 22,
  },
  title: {
    textAlign: 'center',
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 8,
  },
  label: {
    marginTop: 10,
    marginBottom: 6,
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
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
  foto: {
    width: 148,
    height: 112,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  fotoImagem: {
    width: '100%',
    height: '100%',
  },
  fotoTexto: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 18,
  },
  erro: {
    color: colors.dangerText,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 12,
  },
  botao: {
    marginTop: 18,
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoHover: {
    backgroundColor: colors.primaryHover,
  },
  botaoOff: {
    opacity: 0.7,
  },
  botaoTexto: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
});
