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
  View,
} from 'react-native';
import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { ListaHorizontal } from '@/components/lista-horizontal';

import { IconeRelatorio } from '@/components/icone-relatorio';
import { ExcluirRegistroModal } from '@/components/relatorio-modais';
import { colors, fonts, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import { fetchEsportes, fetchEvento } from '@/services/matricula-service';
import { alterarEventoGestor, excluirEventoGestor, fetchEventoGestores } from '@/services/usuarios';
import type { Esporte, Evento } from '@/types/matricula';
import type { EventoGestor } from '@/types/user';
import { normalizar } from '@/utils/relatorio-data';

function mesmosIds(a: number[], b: number[]) {
  if (a.length !== b.length) {
    return false;
  }

  const ordenados = [...b].sort((x, y) => x - y);
  return [...a].sort((x, y) => x - y).every((id, indice) => id === ordenados[indice]);
}

function Cabeca({ desktop }: { desktop: boolean }) {
  return (
    <View style={styles.cabeca}>
      <Text style={[styles.cabecaTexto, desktop ? styles.dAcoes : styles.colAcoes]} />
      <Text style={[styles.cabecaTexto, desktop ? styles.dNome : styles.colNome]}>Nome</Text>
      <Text style={[styles.cabecaTexto, desktop ? styles.dEmail : styles.colEmail]}>Email</Text>
      <Text style={[styles.cabecaTexto, desktop ? styles.dGestor : styles.colGestor]}>Gestor</Text>
      <Text style={[styles.cabecaTexto, desktop ? styles.dContato : styles.colContato]}>Contato</Text>
      <Text style={[styles.cabecaTexto, desktop ? styles.dEsportes : styles.colEsportes]}>Modalidades</Text>
    </View>
  );
}

function Linha({
  item,
  desktop,
  onEditar,
  onExcluir,
}: {
  item: EventoGestor;
  desktop: boolean;
  onEditar: (item: EventoGestor) => void;
  onExcluir: (item: EventoGestor) => void;
}) {
  return (
    <View style={styles.linha}>
      <View style={[styles.acoes, desktop ? styles.dAcoes : styles.colAcoes]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Excluir ${item.nome}`}
          style={({ hovered }) => [styles.acao, hovered && styles.acaoPerigo]}
          onPress={() => onExcluir(item)}
        >
          <Feather name="trash-2" size={22} color={colors.danger} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Editar ${item.nome}`}
          style={({ hovered }) => [styles.acao, hovered && styles.acaoHover]}
          onPress={() => onEditar(item)}
        >
          <Feather name="edit-2" size={22} color={colors.primary} />
        </Pressable>
      </View>
      <Text style={[styles.celula, desktop ? styles.dNome : styles.colNome]}>{item.nome}</Text>
      <Text style={[styles.celula, desktop ? styles.dEmail : styles.colEmail]}>{item.email}</Text>
      <Text style={[styles.celula, desktop ? styles.dGestor : styles.colGestor]}>{item.gestor ? 'Sim' : ''}</Text>
      <Text style={[styles.celula, desktop ? styles.dContato : styles.colContato]}>{item.gestorEvento ? 'Sim' : ''}</Text>
      <Text style={[styles.celula, desktop ? styles.dEsportes : styles.colEsportes]}>
        {item.esportes.map((esporte) => esporte.esporte).join(', ')}
      </Text>
    </View>
  );
}

function EditarGestorModal({
  item,
  esportes,
  erro,
  salvando,
  onClose,
  onSave,
}: {
  item: EventoGestor | null;
  esportes: Esporte[];
  erro: string | null;
  salvando: boolean;
  onClose: () => void;
  onSave: (esportesIds: number[]) => void;
}) {
  const [ids, setIds] = useState<number[]>([]);

  useEffect(() => {
    setIds(item ? item.esportes.map((esporte) => esporte.id) : []);
  }, [item]);

  const opcoes = useMemo(() => {
    const extras = (item?.esportes ?? []).filter((esporte) => !esportes.some((opcao) => opcao.id === esporte.id));
    return [...esportes.map((esporte) => ({ id: esporte.id, esporte: esporte.esporte })), ...extras].sort((a, b) =>
      a.esporte.localeCompare(b.esporte, 'pt-BR'),
    );
  }, [esportes, item]);

  function alternar(id: number) {
    setIds((atual) => (atual.includes(id) ? atual.filter((itemId) => itemId !== id) : [...atual, id]));
  }

  return (
    <Modal visible={item != null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <Text style={styles.modalTitulo}>Editar</Text>
          <Text style={styles.aviso}>{item?.nome}</Text>
          <Text style={styles.dica}>Sem modalidade, a pessoa fica como gestor do evento.</Text>
          <ScrollView style={styles.listaEsportes}>
            {opcoes.map((esporte) => {
              const ativo = ids.includes(esporte.id);

              return (
                <Pressable
                  key={esporte.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: ativo }}
                  style={({ hovered }) => [styles.esporteItem, (hovered || ativo) && styles.esporteAtivo]}
                  onPress={() => alternar(esporte.id)}
                >
                  <Text style={styles.esporteNome}>{esporte.esporte}</Text>
                  <Text style={styles.marca}>{ativo ? '✓' : ''}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}
          <View style={styles.modalAcoes}>
            <Pressable
              accessibilityRole="button"
              style={({ hovered, pressed }) => [styles.outline, (hovered || pressed) && styles.outlineHover]}
              onPress={onClose}
            >
              <Text style={styles.outlineTexto}>Cancelar</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={salvando}
              style={({ hovered, pressed }) => [
                styles.confirmar,
                (hovered || pressed) && styles.confirmarHover,
                salvando && styles.desabilitado,
              ]}
              onPress={() => onSave(ids)}
            >
              <Text style={styles.confirmarTexto}>{salvando ? 'Salvando...' : 'Salvar'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default function ListaGestoresScreen() {
  const router = useRouter();
  const desktop = true;
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const { user, ready } = useAuth();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [lista, setLista] = useState<EventoGestor[]>([]);
  const [esportes, setEsportes] = useState<Esporte[]>([]);
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [editando, setEditando] = useState<EventoGestor | null>(null);
  const [excluindo, setExcluindo] = useState<EventoGestor | null>(null);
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
      const [eventoCarregado, gestores, modalidades] = await Promise.all([
        fetchEvento(eventosId),
        fetchEventoGestores(eventosId),
        fetchEsportes(eventosId),
      ]);
      setEvento(eventoCarregado);
      setLista(gestores);
      setEsportes(modalidades);
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setCarregando(false);
    }
  }, [eventosId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const visiveis = useMemo(() => {
    const termo = normalizar(busca.trim());

    if (!termo) {
      return lista;
    }

    return lista.filter(
      (item) => normalizar(item.nome).includes(termo) || normalizar(item.email).includes(termo),
    );
  }, [busca, lista]);

  async function salvarEdicao(esportesIds: number[]) {
    if (!editando || salvando) {
      return;
    }

    const anteriores = editando.esportes.map((esporte) => esporte.id);

    if (mesmosIds(anteriores, esportesIds)) {
      setEditando(null);
      return;
    }

    const mantidos = anteriores.filter((id) => esportesIds.includes(id));
    const novos = esportesIds.filter((id) => !mantidos.includes(id));
    const ordenados = [...mantidos, ...novos];
    const comEsportes = ordenados.length > 0;

    setSalvando(true);
    setErro(null);

    try {
      await alterarEventoGestor({
        id: editando.id,
        esportesIds: ordenados,
        gestorEvento: editando.gestorEvento,
      });
      setLista((atual) =>
        atual.map((item) =>
          item.id === editando.id
            ? {
                ...item,
                gestor: !comEsportes,
                gestorEsporte: comEsportes,
                esportes: ordenados.map((id) => {
                  const conhecido =
                    editando.esportes.find((esporte) => esporte.id === id) ??
                    esportes.find((esporte) => esporte.id === id);
                  return { id, esporte: conhecido?.esporte ?? '' };
                }),
              }
            : item,
        ),
      );
      setEditando(null);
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
      await excluirEventoGestor(excluindo.id);
      setLista((atual) => atual.filter((item) => item.id !== excluindo.id));
      setExcluindo(null);
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setSalvando(false);
    }
  }

  const listaDados = (
    <FlatList
      data={carregando ? [] : visiveis}
      keyExtractor={(item) => String(item.id)}
      ListHeaderComponent={<Cabeca desktop={desktop} />}
      stickyHeaderIndices={[0]}
      renderItem={({ item }) => (
        <Linha item={item} desktop={desktop} onEditar={setEditando} onExcluir={setExcluindo} />
      )}
      style={styles.lista}
      initialNumToRender={24}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={carregando ? null : <Text style={styles.vazio}>Nenhum gestor encontrado.</Text>}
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
        <View style={styles.card}>
          <View style={styles.topo}>
            <View style={styles.tituloLinha}>
              <IconeRelatorio cor={colors.primary} />
              <Text style={styles.titulo}>Lista de Gestores</Text>
            </View>
            <Text style={styles.total}>Total : {visiveis.length}</Text>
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
          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          {erro && !editando && !excluindo ? <Text style={styles.erro}>{erro}</Text> : null}

          <ListaHorizontal>
            <View style={[styles.tabela, styles.tabelaCheia]}>{listaDados}</View>
          </ListaHorizontal>
        </View>
      </View>

      <EditarGestorModal
        item={editando}
        esportes={esportes}
        erro={editando ? erro : null}
        salvando={salvando}
        onClose={() => setEditando(null)}
        onSave={(esportesIds) => void salvarEdicao(esportesIds)}
      />
      <ExcluirRegistroModal
        aberto={excluindo != null}
        mensagem={`Excluir ${excluindo?.nome ?? ''} da lista de gestores?`}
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
  busca: {
    fontFamily: fonts.sans,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 320,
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
  dAcoes: {
    width: 96,
    flexShrink: 0,
  },
  dNome: {
    flexGrow: 1.3,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  dEmail: {
    flexGrow: 1.2,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  dGestor: {
    width: 80,
    flexShrink: 0,
    textAlign: 'center',
  },
  dContato: {
    width: 80,
    flexShrink: 0,
    textAlign: 'center',
  },
  dEsportes: {
    flexGrow: 2,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  colAcoes: {
    width: 96,
  },
  colNome: {
    width: 300,
    paddingRight: 8,
  },
  colEmail: {
    width: 250,
    paddingRight: 8,
  },
  colGestor: {
    width: 80,
    textAlign: 'center',
  },
  colContato: {
    width: 80,
    textAlign: 'center',
  },
  colEsportes: {
    width: 500,
  },
  acoes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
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
    maxWidth: 480,
    maxHeight: '90%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 12,
  },
  modalTitulo: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  aviso: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 16,
    textAlign: 'center',
  },
  dica: {
    fontFamily: fonts.sans,
    color: colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
  },
  listaEsportes: {
    maxHeight: 280,
  },
  esporteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  esporteAtivo: {
    backgroundColor: colors.primarySoft,
  },
  esporteNome: {
    fontFamily: fonts.sans,
    flex: 1,
    color: colors.text,
    fontSize: 15,
  },
  marca: {
    width: 18,
    color: colors.primary,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  modalAcoes: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  outline: {
    minWidth: 120,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  outlineHover: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  outlineTexto: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  confirmar: {
    minWidth: 120,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmarHover: {
    backgroundColor: colors.primaryHover,
  },
  confirmarTexto: {
    fontFamily: fonts.sans,
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  desabilitado: {
    opacity: 0.5,
  },
});
