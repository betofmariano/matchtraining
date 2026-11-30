import Feather from '@expo/vector-icons/Feather';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { colors, radius } from '@/constants/theme';
import {
  aguardarAppInstalado,
  copiarEnderecoMatchTraining,
  fecharAposInstalacaoAndroid,
  solicitarInstalacao,
  usePwaInstall,
} from '@/hooks/use-pwa-install';
import { detectIosBrowser, type DeviceChoice, type InstallOutcome, type IosBrowserName } from '@/utils/pwa-install';

type IconName = ComponentProps<typeof Feather>['name'];

type InstalarAplicativoModalProps = {
  visible: boolean;
  onClose: () => void;
};

const PASSOS_ANDROID: { id: string; icone: IconName; texto: string }[] = [
  { id: 'menu', icone: 'more-vertical', texto: 'Abra o menu do navegador.' },
  {
    id: 'instalar',
    icone: 'download',
    texto: 'Procure Instalar aplicativo ou Adicionar à tela inicial.',
  },
  {
    id: 'nome',
    icone: 'info',
    texto: 'O nome da opção pode variar conforme o navegador.',
  },
  {
    id: 'confirmar',
    icone: 'smartphone',
    texto: 'Confirme a instalação e procure o ícone do MatchTraining na lista de aplicativos do celular.',
  },
];

function Destaque({ children }: { children: string }) {
  return <Text style={styles.passoDestaque}>{children}</Text>;
}

function instrucaoCompartilhar(navegador: IosBrowserName | null): ReactNode {
  if (navegador === 'safari') {
    return (
      <Text style={styles.passoTexto}>
        Toque no ícone <Destaque>Compartilhar</Destaque>, na parte de baixo da tela.
      </Text>
    );
  }
  if (navegador === 'chrome') {
    return (
      <Text style={styles.passoTexto}>
        Toque no ícone <Destaque>Compartilhar</Destaque>, ao lado do endereço, no topo da tela.
      </Text>
    );
  }
  return (
    <Text style={styles.passoTexto}>
      Toque no ícone <Destaque>Compartilhar</Destaque>.
    </Text>
  );
}

function passosIos(navegador: IosBrowserName | null): { id: string; icone: IconName; texto: ReactNode }[] {
  const mostraNotaBarra = navegador === 'safari' || navegador === 'chrome';

  return [
    {
      id: 'compartilhar',
      icone: 'share',
      texto: (
        <View style={styles.passoColuna}>
          {instrucaoCompartilhar(navegador)}
          {mostraNotaBarra ? (
            <Text style={styles.passoNota}>
              Se a barra de endereço estiver do outro lado da tela, procure o ícone lá.
            </Text>
          ) : null}
          <Text style={styles.passoNota}>
            Se o ícone de compartilhar não estiver visível, toque nas três barras ao lado do endereço e procure{' '}
            <Destaque>Compartilhar</Destaque>.
          </Text>
        </View>
      ),
    },
    {
      id: 'tela-inicio',
      icone: 'chevron-down',
      texto: (
        <Text style={styles.passoTexto}>
          Escolha <Destaque>Adicionar à Tela de Início</Destaque>. Se a opção estiver oculta, toque em{' '}
          <Destaque>Ver mais</Destaque>.
        </Text>
      ),
    },
    {
      id: 'abrir-como-app',
      icone: 'smartphone',
      texto: (
        <Text style={styles.passoTexto}>
          Se aparecer <Destaque>Abrir como App</Destaque>, deixe a opção ativada.
        </Text>
      ),
    },
    {
      id: 'adicionar',
      icone: 'check-circle',
      texto: (
        <Text style={styles.passoTexto}>
          Toque em <Destaque>Adicionar</Destaque>.
        </Text>
      ),
    },
  ];
}

function Passo({ numero, icone, texto }: { numero: number; icone: IconName; texto: ReactNode }) {
  return (
    <View style={styles.passo}>
      <View style={styles.numero}>
        <Text style={styles.numeroTexto}>{numero}</Text>
      </View>
      <Feather name={icone} size={22} color={colors.primary} />
      {typeof texto === 'string' ? <Text style={styles.passoTexto}>{texto}</Text> : texto}
    </View>
  );
}

function ListaPassos({ passos }: { passos: { id: string; icone: IconName; texto: ReactNode }[] }) {
  return (
    <View style={styles.passos}>
      {passos.map((passo, indice) => (
        <Passo key={passo.id} numero={indice + 1} icone={passo.icone} texto={passo.texto} />
      ))}
    </View>
  );
}

function Aviso({ message, tone }: { message: string; tone: 'info' | 'success' }) {
  return (
    <View style={[styles.avisoCaixa, tone === 'success' ? styles.avisoSucesso : styles.avisoInfo]}>
      <Text style={styles.avisoMensagem}>{message}</Text>
    </View>
  );
}

function Botao({
  label,
  icon,
  onPress,
  loading = false,
  labelLines,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  loading?: boolean;
  labelLines?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={loading}
      onPress={onPress}
      style={({ pressed }) => [styles.botao, pressed && styles.botaoPressionado, loading && styles.botaoInativo]}
    >
      {loading ? (
        <ActivityIndicator color={colors.surface} />
      ) : (
        <View style={styles.botaoConteudo}>
          {icon ? <Feather name={icon} size={22} color={colors.surface} /> : null}
          <Text numberOfLines={labelLines ?? 2} style={styles.botaoTexto}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

function BotaoCopiar({
  copia,
  endereco,
  onCopiar,
}: {
  copia: 'ok' | 'falha' | null;
  endereco: string;
  onCopiar: () => void;
}) {
  return (
    <View style={styles.bloco}>
      <Botao label="Copiar endereço do MatchTraining" icon="copy" labelLines={2} onPress={onCopiar} />
      {copia === 'ok' ? <Aviso tone="success" message="Endereço copiado." /> : null}
      {copia === 'falha' ? (
        <View style={styles.bloco}>
          <Aviso tone="info" message="Não foi possível copiar automaticamente. Selecione o endereço abaixo." />
          <TextInput
            accessibilityLabel="Endereço do MatchTraining"
            value={endereco}
            editable={false}
            selectTextOnFocus
            multiline
            style={styles.endereco}
          />
        </View>
      ) : null}
    </View>
  );
}

export function InstalarAplicativoModal({ visible, onClose }: InstalarAplicativoModalProps) {
  const { height } = useWindowDimensions();
  const { device, inApp, promptDisponivel, mode } = usePwaInstall();
  const [escolhaManual, setEscolhaManual] = useState<DeviceChoice | null>(null);
  const [mostrarInterno, setMostrarInterno] = useState(false);
  const [resultado, setResultado] = useState<InstallOutcome | null>(null);
  const [instalando, setInstalando] = useState(false);
  const [aguardandoSistema, setAguardandoSistema] = useState(false);
  const [verOrientacoes, setVerOrientacoes] = useState(false);
  const [copia, setCopia] = useState<'ok' | 'falha' | null>(null);
  const [endereco, setEndereco] = useState('');
  const [bannerLiberado, setBannerLiberado] = useState(false);
  const estavaAberto = useRef(false);

  useEffect(() => {
    const abriu = visible && !estavaAberto.current;
    estavaAberto.current = visible;
    if (!abriu) {
      return;
    }
    setEscolhaManual(null);
    setMostrarInterno(inApp);
    setResultado(null);
    setInstalando(false);
    setAguardandoSistema(false);
    setVerOrientacoes(false);
    setCopia(null);
    setEndereco('');
    setBannerLiberado(false);
  }, [visible, device, inApp]);

  async function copiar() {
    const resposta = await copiarEnderecoMatchTraining();
    setEndereco(resposta.url);
    setCopia(resposta.ok ? 'ok' : 'falha');
  }

  function instalar() {
    setInstalando(true);
    const esperaInstalacao = aguardarAppInstalado(20000);
    void solicitarInstalacao().then(async (resposta) => {
      setInstalando(false);
      if (resposta !== 'accepted') {
        setResultado(resposta);
        setVerOrientacoes(true);
        return;
      }
      setAguardandoSistema(true);
      await esperaInstalacao;
      setAguardandoSistema(false);
      setResultado(resposta);
    });
  }

  function confirmarFechamentoAndroid() {
    fecharAposInstalacaoAndroid();
    onClose();
  }

  const aparelho = device ?? escolhaManual;
  const navegadorIos =
    Platform.OS === 'web' && typeof navigator !== 'undefined' ? detectIosBrowser(navigator.userAgent) : null;
  const aceiteAndroid = resultado === 'accepted' && aparelho === 'android';

  useEffect(() => {
    if (!aceiteAndroid) {
      setBannerLiberado(false);
      return;
    }
    const espera = setTimeout(() => setBannerLiberado(true), 5000);
    return () => clearTimeout(espera);
  }, [aceiteAndroid]);

  const instalado = mode === 'installed' || resultado === 'accepted';
  const podeInstalar = promptDisponivel && resultado == null && !instalado;
  const opcoesAparelho: { id: DeviceChoice; rotulo: string }[] = device
    ? [{ id: device, rotulo: device === 'ios' ? 'iPhone/iPad' : 'Android' }]
    : [
        { id: 'android', rotulo: 'Android' },
        { id: 'ios', rotulo: 'iPhone/iPad' },
      ];
  const alturaCard = Math.max(240, height - 48);
  const alturaRolagem = Math.max(120, alturaCard - 68);
  let conteudo: ReactNode;

  if (instalado) {
    conteudo = (
      <View style={styles.sucesso}>
        <Feather name="smartphone" size={42} color={colors.primary} />
        <Text style={styles.sucessoTexto}>
          {aparelho === 'ios'
            ? 'Instalação confirmada. Abra o MatchTraining pelo ícone na tela inicial.'
            : 'Instalação confirmada. Procure o ícone do MatchTraining na lista de aplicativos do celular. Se ele não estiver na tela inicial, segure o ícone e escolha Adicionar à tela inicial.'}
        </Text>
      </View>
    );
  } else if (aparelho == null) {
    conteudo = <Text style={styles.intro}>Escolha Android ou iPhone/iPad para ver as orientações.</Text>;
  } else if (aparelho === 'ios') {
    conteudo = <ListaPassos passos={passosIos(navegadorIos)} />;
  } else {
    conteudo = (
      <View style={styles.bloco}>
        {resultado === 'dismissed' ? (
          <Aviso tone="info" message="A instalação foi cancelada. Você pode continuar pelo menu do navegador." />
        ) : null}
        {resultado === 'unavailable' ? (
          <Aviso tone="info" message="A instalação pelo botão não abriu. Use o menu do navegador." />
        ) : null}
        {!podeInstalar && resultado == null ? (
          <Aviso
            tone="info"
            message="A instalação pelo botão não está disponível neste navegador. Use o menu do navegador. Se Instalar aplicativo não aparecer, apague o MatchTraining em Configurações do celular, em Aplicativos, e abra este site de novo no Chrome."
          />
        ) : null}
        {podeInstalar ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setVerOrientacoes((atual) => !atual)}
            style={styles.link}
          >
            <Text style={styles.linkTexto}>
              {verOrientacoes ? 'Ocultar orientações' : 'Ver orientações do navegador'}
            </Text>
          </Pressable>
        ) : null}
        {!podeInstalar || verOrientacoes ? (
          <>
            <ListaPassos passos={PASSOS_ANDROID} />
            <Text style={styles.nota}>
              O ícone pode não aparecer na tela inicial. Para fixá-lo lá, segure o ícone do MatchTraining e escolha
              Adicionar à tela inicial.
            </Text>
          </>
        ) : null}
      </View>
    );
  }

  const confirmarFechamento = aceiteAndroid && bannerLiberado;
  if (visible && (aguardandoSistema || (aceiteAndroid && !bannerLiberado))) {
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => undefined}>
        <Pressable style={styles.overlay} onPress={(event) => event.stopPropagation()}>
          <Pressable style={[styles.card, { maxHeight: alturaCard }]} onPress={(event) => event.stopPropagation()}>
            <View style={styles.espera}>
              <ActivityIndicator color={colors.primary} size="large" />
              <Text style={[styles.avisoFechar, styles.avisoCentro]}>
                {aguardandoSistema
                  ? 'O celular está instalando o MatchTraining. Não feche o Chrome.'
                  : 'Concluindo a instalação...'}
              </Text>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    );
  }

  if (confirmarFechamento) {
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={confirmarFechamentoAndroid}>
        <Pressable style={styles.overlay} onPress={(event) => event.stopPropagation()}>
          <Pressable style={[styles.card, { maxHeight: alturaCard }]} onPress={(event) => event.stopPropagation()}>
            <View style={styles.cabecalho}>
              <Text style={styles.titulo}>Instalação concluída</Text>
            </View>
            <ScrollView bounces={false} style={{ maxHeight: alturaRolagem }} contentContainerStyle={styles.conteudo}>
              <Text style={styles.avisoFechar}>O navegador será fechado.</Text>
              <Text style={styles.avisoFechar}>Procure o ícone do MatchTraining na tela do celular.</Text>
              <Text style={styles.avisoFechar}>
                Se o ícone não estiver na tela, procure em Aplicativos instalados e arraste o ícone para a tela inicial.
              </Text>
            </ScrollView>
            <View style={styles.avisoAcao}>
              <Botao label="OK" onPress={confirmarFechamentoAndroid} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.card, { maxHeight: alturaCard }]} onPress={(event) => event.stopPropagation()}>
          <View style={styles.cabecalho}>
            <Text style={styles.titulo}>
              {aparelho === 'ios' ? 'Instalar o MatchTraining no iPhone/iPad' : 'Instalar no celular'}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={onClose} style={styles.fechar}>
              <Feather name="x" size={26} color={colors.text} />
            </Pressable>
          </View>
          <ScrollView bounces={false} style={{ maxHeight: alturaRolagem }} contentContainerStyle={styles.conteudo}>
            {mostrarInterno && !instalado ? (
              <View style={styles.interno}>
                <View style={styles.internoTitulo}>
                  <Feather name="external-link" size={22} color={colors.text} />
                  <Text style={styles.internoTituloTexto}>Abra no navegador do celular</Text>
                </View>
                <Text style={styles.passoTexto}>Abra o menu desta janela e procure a opção de abrir no navegador.</Text>
                <Text style={styles.nota}>
                  Se não encontrar essa opção, copie o endereço e cole no Safari ou no Chrome.
                </Text>
                <BotaoCopiar copia={copia} endereco={endereco} onCopiar={() => void copiar()} />
              </View>
            ) : null}
            {podeInstalar ? (
              <Botao label="Instalar MatchTraining" icon="smartphone" onPress={instalar} loading={instalando} />
            ) : null}
            {instalado || device === 'ios' ? null : (
              <View style={styles.aparelhos}>
                {opcoesAparelho.map((opcao) => (
                  <Pressable
                    key={opcao.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: aparelho === opcao.id }}
                    onPress={() => {
                      if (!device) {
                        setEscolhaManual(opcao.id);
                      }
                    }}
                    style={[
                      styles.aparelho,
                      device == null && styles.aparelhoEscolha,
                      aparelho === opcao.id && styles.aparelhoAtivo,
                    ]}
                  >
                    <Text style={styles.aparelhoTexto}>{opcao.rotulo}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            {conteudo}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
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
    overflow: 'hidden',
  },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 20,
    paddingRight: 8,
    paddingTop: 12,
    paddingBottom: 20,
    gap: 8,
  },
  titulo: {
    flex: 1,
    color: colors.text,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
  },
  fechar: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  conteudo: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 16,
  },
  bloco: {
    gap: 12,
  },
  intro: {
    color: colors.text,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  nota: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 21,
  },
  aparelhos: {
    flexDirection: 'row',
    gap: 10,
  },
  aparelho: {
    minHeight: 64,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 10,
  },
  aparelhoEscolha: {
    flex: 1,
  },
  aparelhoAtivo: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  aparelhoTexto: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  passos: {
    gap: 12,
  },
  passo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  numero: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numeroTexto: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: '800',
  },
  passoColuna: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    gap: 8,
  },
  passoDestaque: {
    fontWeight: '800',
  },
  passoNota: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  passoTexto: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    color: colors.text,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  interno: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 12,
  },
  internoTitulo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  internoTituloTexto: {
    flex: 1,
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
  },
  link: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  linkTexto: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    textDecorationLine: 'underline',
  },
  endereco: {
    color: colors.text,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: '700',
  },
  sucesso: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  sucessoTexto: {
    color: colors.text,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '700',
    textAlign: 'center',
  },
  avisoFechar: {
    color: colors.text,
    fontSize: 22,
    lineHeight: 32,
    fontWeight: '700',
  },
  avisoCentro: {
    textAlign: 'center',
  },
  avisoAcao: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  espera: {
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 32,
  },
  avisoCaixa: {
    borderRadius: radius.md,
    padding: 14,
    borderWidth: 1,
  },
  avisoInfo: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.border,
  },
  avisoSucesso: {
    backgroundColor: colors.successBg,
    borderColor: '#B7E4C7',
  },
  avisoMensagem: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  botao: {
    minHeight: 60,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    alignSelf: 'stretch',
    backgroundColor: colors.primary,
  },
  botaoPressionado: {
    backgroundColor: colors.primaryHover,
  },
  botaoInativo: {
    opacity: 0.55,
  },
  botaoConteudo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
  },
  botaoTexto: {
    flexShrink: 1,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
    color: colors.surface,
  },
});
