import Feather from '@expo/vector-icons/Feather';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { ListaHorizontal } from '@/components/lista-horizontal';

import { IconeRelatorio } from '@/components/icone-relatorio';
import { Dropdown } from '@/components/dropdown';
import { ExcluirRegistroModal } from '@/components/relatorio-modais';
import { colors, fonts, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import {
  confirmarAtestado,
  excluirAtestado,
  fetchAtestadosEnviados,
  fetchEvento,
} from '@/services/matricula-service';
import type { AtestadoEnviado, Evento } from '@/types/matricula';
import { formatarMatriculaEm, normalizar } from '@/utils/relatorio-data';

const LARGURA_CARD = 800;
const FLEX_NOME = 1.4;
const FLEX_MODALIDADES = 1;
const FLEX_DATA = 0.7;
const FLEX_TOTAL = FLEX_NOME + FLEX_MODALIDADES + FLEX_DATA;
const LARGURA_FIXA = 16 + 48 + 48 + 48;

function larguraColunaModalidades(larguraTabela: number) {
  const flexEspaco = Math.max(0, larguraTabela - LARGURA_FIXA);
  return Math.round((flexEspaco * FLEX_MODALIDADES) / FLEX_TOTAL);
}

function modalidadesVisiveis(lista: string[]) {
  const vistas = new Set<string>();

  return lista.filter((item) => {
    if (vistas.has(item)) {
      return false;
    }

    vistas.add(item);
    return true;
  });
}

function urlAtestado(valor: string) {
  if (valor.startsWith('//')) {
    return `https:${valor}`;
  }

  return valor;
}

function Caixa({
  marcado,
  onPress,
  label,
}: {
  marcado: boolean;
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: marcado }}
      style={styles.check}
      onPress={onPress}
    >
      <View style={[styles.caixa, marcado && styles.caixaOn]}>
        {marcado ? <Text style={styles.marca}>✓</Text> : null}
      </View>
      <Text style={styles.checkLabel}>{label}</Text>
    </Pressable>
  );
}

function Cabeca({ desktop, ocultarModalidades }: { desktop: boolean; ocultarModalidades: boolean }) {
  return (
    <View style={styles.cabeca}>
      <Text style={[styles.cabecaTexto, desktop ? styles.dOlho : styles.colOlho]} />
      <Text style={[styles.cabecaTexto, desktop ? styles.dNome : styles.colNome]}>Nome</Text>
      {ocultarModalidades ? null : (
        <Text style={[styles.cabecaTexto, desktop ? styles.dModalidades : styles.colModalidades]}>Modalidades</Text>
      )}
      <Text style={[styles.cabecaTexto, desktop ? styles.dData : styles.colData]}>Enviado em</Text>
      <Text style={[styles.cabecaTexto, desktop ? styles.dConf : styles.colConf]} />
      <Text style={[styles.cabecaTexto, desktop ? styles.dLixo : styles.colLixo]} />
    </View>
  );
}

function Linha({
  item,
  desktop,
  onVer,
  onConfirmar,
  onExcluir,
  ocultarModalidades,
}: {
  item: AtestadoEnviado;
  desktop: boolean;
  onVer: (item: AtestadoEnviado) => void;
  onConfirmar: (item: AtestadoEnviado) => void;
  onExcluir: (item: AtestadoEnviado) => void;
  ocultarModalidades: boolean;
}) {
  return (
    <View style={styles.linha}>
      <View style={[styles.centro, desktop ? styles.dOlho : styles.colOlho]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver atestado de ${item.nome}`}
          style={({ hovered }) => [styles.acao, hovered && styles.acaoHover]}
          onPress={() => onVer(item)}
        >
          <Feather name="eye" size={22} color={colors.primary} />
        </Pressable>
      </View>
      <Text style={[styles.celula, desktop ? styles.dNome : styles.colNome]}>{item.nome}</Text>
      {ocultarModalidades ? null : (
        <Text style={[styles.celula, desktop ? styles.dModalidades : styles.colModalidades]}>
          {modalidadesVisiveis(item.modalidades).join(', ')}
        </Text>
      )}
      <Text style={[styles.celula, desktop ? styles.dData : styles.colData]}>{formatarMatriculaEm(item.created_at)}</Text>
      <View style={[styles.centro, desktop ? styles.dConf : styles.colConf]}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={item.confirmado ? `Confirmado: ${item.nome}` : `Pendente: ${item.nome}`}
          accessibilityState={{ checked: item.confirmado }}
          onPress={() => onConfirmar(item)}
        >
          <View style={[styles.caixa, item.confirmado && styles.caixaOn]}>
            {item.confirmado ? <Text style={styles.marca}>✓</Text> : null}
          </View>
        </Pressable>
      </View>
      <View style={[styles.centro, desktop ? styles.dLixo : styles.colLixo]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Excluir atestado de ${item.nome}`}
          style={({ hovered }) => [styles.acao, hovered && styles.acaoPerigo]}
          onPress={() => onExcluir(item)}
        >
          <Feather name="trash-2" size={22} color={colors.danger} />
        </Pressable>
      </View>
    </View>
  );
}

export default function ListaAtestadosScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const desktop = true;
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const { user, ready } = useAuth();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [lista, setLista] = useState<AtestadoEnviado[]>([]);
  const [busca, setBusca] = useState('');
  const [modalidade, setModalidade] = useState('');
  const [somentePendentes, setSomentePendentes] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [vendo, setVendo] = useState<AtestadoEnviado | null>(null);
  const [proporcao, setProporcao] = useState(0.75);
  const [excluindo, setExcluindo] = useState<AtestadoEnviado | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (ready && !user) {
      router.replace('/login');
    }
  }, [ready, router, user]);

  const carregar = useCallback(async () => {
    if (!Number.isFinite(eventosId) || eventosId <= 0) {
      setErro('Evento inválido.');
      setCarregando(false);
      return;
    }

    setCarregando(true);
    setErro(null);

    try {
      const [eventoCarregado, atestados] = await Promise.all([
        fetchEvento(eventosId),
        fetchAtestadosEnviados(eventosId),
      ]);
      setEvento(eventoCarregado);
      setLista(atestados);
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setCarregando(false);
    }
  }, [eventosId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const modalidades = useMemo(() => {
    const vistas = new Set<string>();
    for (const item of lista) {
      for (const nome of item.modalidades) {
        const texto = nome.trim();
        if (texto) {
          vistas.add(texto);
        }
      }
    }
    return [...vistas].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [lista]);

  const visiveis = useMemo(() => {
    const termo = normalizar(busca.trim());
    const modalidadeEscolhida = normalizar(modalidade);

    return lista.filter((item) => {
      if (somentePendentes ? item.confirmado : !item.confirmado) {
        return false;
      }

      if (modalidadeEscolhida && !item.modalidades.some((nome) => normalizar(nome) === modalidadeEscolhida)) {
        return false;
      }

      if (!termo) {
        return true;
      }

      return normalizar(item.nome).includes(termo);
    });
  }, [busca, lista, modalidade, somentePendentes]);

  async function alternarConfirmacao(item: AtestadoEnviado) {
    if (salvando) {
      return;
    }

    const confirmado = !item.confirmado;
    setSalvando(true);
    setErro(null);

    try {
      await confirmarAtestado(item, confirmado);
      setLista((atual) => atual.map((linha) => (linha.id === item.id ? { ...linha, confirmado } : linha)));
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setSalvando(false);
    }
  }

  async function confirmarExclusao() {
    if (!excluindo || salvando) {
      return;
    }

    setSalvando(true);
    setErro(null);

    try {
      await excluirAtestado(excluindo.id);
      setLista((atual) => atual.filter((item) => item.id !== excluindo.id));
      setExcluindo(null);
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setSalvando(false);
    }
  }

  const ocultarModalidades = Boolean(modalidade);
  const larguraCard = Math.min(LARGURA_CARD, Math.max(320, width - 32));
  const larguraTabela = Math.max(280, larguraCard - 40);
  const colunaModalidades = ocultarModalidades ? larguraColunaModalidades(larguraTabela) : 0;
  const larguraMinima = Math.max(280, larguraTabela - colunaModalidades);
  const maxWidthCard = Math.max(320, larguraCard - colunaModalidades);

  const listaDados = (
    <FlatList
      data={carregando ? [] : visiveis}
      keyExtractor={(item) => String(item.id)}
      ListHeaderComponent={<Cabeca desktop={desktop} ocultarModalidades={ocultarModalidades} />}
      stickyHeaderIndices={[0]}
      renderItem={({ item }) => (
        <Linha
          item={item}
          desktop={desktop}
          onVer={setVendo}
          onConfirmar={(linha) => void alternarConfirmacao(linha)}
          onExcluir={setExcluindo}
          ocultarModalidades={ocultarModalidades}
        />
      )}
      style={styles.lista}
      initialNumToRender={24}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={carregando ? null : <Text style={styles.vazio}>Nenhum atestado encontrado.</Text>}
    />
  );

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="link" accessibilityLabel="Ir para a página inicial" onPress={() => router.push('/')}>
          {evento?.logoUrl ? (
            <Image source={{ uri: evento.logoUrl }} style={styles.logo} resizeMode="contain" />
          ) : (
            <View style={styles.logo} />
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/gestao/[eventosId]', params: { eventosId: String(eventosId) } })}
        >
          <Text style={styles.voltar}>Gestão</Text>
        </Pressable>
        <CabecalhoUsuario
          onVoltar={() => router.push({ pathname: '/gestao/[eventosId]', params: { eventosId: String(eventosId) } })}
        />
      </View>

      <View style={styles.page}>
        <View style={[styles.card, maxWidthCard != null && { maxWidth: maxWidthCard }]}>
          <View style={styles.topo}>
            <View style={styles.tituloLinha}>
              <IconeRelatorio cor={colors.primary} />
              <Text style={styles.titulo}>Lista de Atestados Enviados</Text>
            </View>
            <Text style={styles.total}>Total : {visiveis.length}</Text>
          </View>
          <View style={styles.buscaLinha}>
            <View style={styles.filtro}>
              <Dropdown
                value={modalidade}
                placeholder="Selecione a Modalidade"
                options={modalidades.map((nome) => ({ value: nome, label: nome }))}
                onChange={setModalidade}
              />
            </View>
            <TextInput
              value={busca}
              onChangeText={setBusca}
              placeholder="Procurar por nome..."
              placeholderTextColor={colors.placeholder}
              style={styles.busca}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Caixa marcado={somentePendentes} onPress={() => setSomentePendentes((valor) => !valor)} label="Pendentes" />
          </View>
          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          {erro && !excluindo ? <Text style={styles.erro}>{erro}</Text> : null}

          <ListaHorizontal larguraMinima={larguraMinima}>
            <View style={[styles.tabela, styles.tabelaCheia]}>{listaDados}</View>
          </ListaHorizontal>
        </View>
      </View>

      <Modal visible={vendo != null} transparent animationType="fade" onRequestClose={() => setVendo(null)}>
        <View style={styles.backdrop}>
          <View style={[styles.modal, { width: Math.min(width - 64, 1040), maxHeight: Math.min(height - 96, 640) }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fechar"
              style={({ hovered, pressed }) => [styles.fechar, (hovered || pressed) && styles.fecharHover]}
              onPress={() => setVendo(null)}
            >
              <Feather name="x" size={22} color={colors.text} />
            </Pressable>
            <Text style={styles.modalTitulo}>{vendo?.nome}</Text>
            {vendo?.atestado ? (
              <ScrollView style={[styles.rolagem, { maxHeight: Math.min(height - 190, 540) }]}>
                <Image
                  source={{ uri: urlAtestado(vendo.atestado) }}
                  style={[styles.imagem, { aspectRatio: proporcao }]}
                  resizeMode="contain"
                  onLoad={(event) => {
                    const origem = event.nativeEvent?.source;
                    const alvo = event.nativeEvent?.target as { naturalWidth?: number; naturalHeight?: number } | undefined;
                    const largura = origem?.width || alvo?.naturalWidth || 0;
                    const altura = origem?.height || alvo?.naturalHeight || 0;

                    if (largura > 0 && altura > 0) {
                      setProporcao(largura / altura);
                    }
                  }}
                />
              </ScrollView>
            ) : (
              <Text style={styles.vazio}>Atestado sem arquivo.</Text>
            )}
          </View>
        </View>
      </Modal>
      <ExcluirRegistroModal
        aberto={excluindo != null}
        mensagem={`Excluir o atestado de ${excluindo?.nome ?? ''}?`}
        erro={excluindo ? erro : null}
        salvando={salvando}
        onClose={() => setExcluindo(null)}
        onConfirm={() => void confirmarExclusao()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.page,
  },
  header: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 2,
    borderBottomColor: '#E89520',
    paddingHorizontal: 8,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logo: {
    width: 44,
    height: 44,
  },
  voltar: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  page: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  card: {
    flex: 1,
    width: '100%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 20,
    gap: 14,
  },
  topo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  tituloLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 10,
  },
  titulo: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 34,
  },
  total: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  buscaLinha: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    flexWrap: 'wrap',
  },
  filtro: {
    width: 400,
    flexGrow: 0,
    flexShrink: 0,
  },
  busca: {
    fontFamily: fonts.sans,
    width: 280,
    flexGrow: 0,
    flexShrink: 0,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
    textAlign: 'center',
  },
  check: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  caixa: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caixaOn: {
    backgroundColor: colors.primary,
  },
  marca: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 16,
  },
  checkLabel: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  tabelaScroll: {
    flex: 1,
    alignSelf: 'stretch',
  },
  tabelaConteudo: {
    flexGrow: 1,
  },
  tabela: {
    flex: 1,
    width: '100%',
    minWidth: 0,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  tabelaCheia: {
    width: '100%',
  },
  cabeca: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  cabecaTexto: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  lista: {
    flex: 1,
  },
  linha: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E8C56B',
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    minHeight: 44,
  },
  celula: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 14,
  },
  centro: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dOlho: {
    width: 48,
    flexShrink: 0,
  },
  dNome: {
    flexGrow: FLEX_NOME,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  dModalidades: {
    flexGrow: FLEX_MODALIDADES,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  dData: {
    flexGrow: FLEX_DATA,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    textAlign: 'center',
  },
  dConf: {
    width: 48,
    flexShrink: 0,
  },
  dLixo: {
    width: 48,
    flexShrink: 0,
  },
  colOlho: {
    width: 48,
  },
  colNome: {
    width: 220,
    paddingRight: 8,
  },
  colModalidades: {
    width: 260,
    paddingRight: 8,
  },
  colData: {
    width: 150,
    textAlign: 'center',
  },
  colConf: {
    width: 52,
  },
  colLixo: {
    width: 52,
  },
  acao: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  acaoHover: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  acaoPerigo: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.danger,
  },
  vazio: {
    fontFamily: fonts.sans,
    color: colors.textMuted,
    textAlign: 'center',
    padding: 16,
  },
  erro: {
    color: colors.dangerText,
    textAlign: 'center',
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modal: {
    width: '100%',
    maxWidth: 1040,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 12,
    alignItems: 'center',
  },
  modalTitulo: {
    fontFamily: fonts.sans,
    alignSelf: 'stretch',
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  rolagem: {
    alignSelf: 'stretch',
    width: '100%',
  },
  imagem: {
    width: '100%',
    backgroundColor: colors.page,
  },
  fechar: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 1,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fecharHover: {
    backgroundColor: colors.primarySoft,
  },
});
