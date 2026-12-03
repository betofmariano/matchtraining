import Feather from '@expo/vector-icons/Feather';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { ListaHorizontal } from '@/components/lista-horizontal';

import { Dropdown } from '@/components/dropdown';
import { IconeRelatorio } from '@/components/icone-relatorio';
import { EditarTurmaModal, ExcluirRegistroModal } from '@/components/relatorio-modais';
import { colors, fonts, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import {
  alterarListaEspera,
  excluirListaEspera,
  fetchEsportes,
  fetchEvento,
  fetchListaEspera,
  fetchListaEsperaItem,
  fetchTurmas,
  gerarAlunoDaEspera,
} from '@/services/matricula-service';
import type { Esporte, Evento, ListaEspera, Turma } from '@/types/matricula';
import { formatarMatriculaEm, normalizar } from '@/utils/relatorio-data';

function mensagemAlerta(caught: unknown): string {
  const texto = getSafeMessage(caught);
  if (texto.toLowerCase().includes('duplicate record')) {
    return 'Este aluno já está gerado nessa turma.';
  }
  return texto;
}

const LARGURA_MINIMA = 1200;
const FLEX_NOME = 1.6;
const FLEX_MODALIDADE = 1.2;
const FLEX_TURMA = 2;
const FLEX_TELEFONE = 0.8;
const FLEX_DATA = 0.8;
const FLEX_TOTAL = FLEX_NOME + FLEX_MODALIDADE + FLEX_TURMA + FLEX_TELEFONE + FLEX_DATA;
const LARGURA_FIXA = 16 + 140;

function larguraColunasOcultas(larguraTabela: number, ocultarModalidade: boolean, ocultarTurma: boolean) {
  const flexOculto = (ocultarModalidade ? FLEX_MODALIDADE : 0) + (ocultarTurma ? FLEX_TURMA : 0);
  const flexEspaco = Math.max(0, larguraTabela - LARGURA_FIXA);
  return Math.round((flexEspaco * flexOculto) / FLEX_TOTAL);
}

function compararEntrada(a: ListaEspera, b: ListaEspera) {
  if (a.created_at == null && b.created_at == null) {
    return a.id - b.id;
  }
  if (a.created_at == null) {
    return 1;
  }
  if (b.created_at == null) {
    return -1;
  }
  if (a.created_at !== b.created_at) {
    return a.created_at - b.created_at;
  }
  return a.id - b.id;
}

function Cabeca({
  desktop,
  ocultarModalidade,
  ocultarTurma,
}: {
  desktop: boolean;
  ocultarModalidade: boolean;
  ocultarTurma: boolean;
}) {
  const nome = desktop ? styles.dNome : styles.colNome;
  const esporte = desktop ? styles.dEsporte : styles.colEsporte;
  const turma = desktop ? styles.dTurma : styles.colTurma;
  const telefone = desktop ? styles.dTelefone : styles.colTelefone;
  const data = desktop ? styles.dData : styles.colData;
  const acoes = desktop ? styles.dAcoes : styles.colAcoes;

  return (
    <View style={styles.cabeca}>
      <Text style={[styles.cabecaTexto, nome]}>Nome</Text>
      {ocultarModalidade ? null : <Text style={[styles.cabecaTexto, esporte]}>Modalidade</Text>}
      {ocultarTurma ? null : <Text style={[styles.cabecaTexto, turma]}>Turma</Text>}
      <Text style={[styles.cabecaTexto, telefone]}>Telefone</Text>
      <Text style={[styles.cabecaTexto, data]}>Entrou em</Text>
      <Text style={[styles.cabecaTexto, acoes]}>Ações</Text>
    </View>
  );
}

function Linha({
  item,
  desktop,
  ocultarModalidade,
  ocultarTurma,
  posicao,
  onEditar,
  onExcluir,
  onGerar,
}: {
  item: ListaEspera;
  desktop: boolean;
  ocultarModalidade: boolean;
  ocultarTurma: boolean;
  posicao: number | null;
  onEditar: (item: ListaEspera) => void;
  onExcluir: (item: ListaEspera) => void;
  onGerar: (item: ListaEspera) => void;
}) {
  return (
    <View style={styles.linha}>
      <Text style={[styles.celula, desktop ? styles.dNome : styles.colNome]} numberOfLines={1}>
        {item.nome}
      </Text>
      {ocultarModalidade ? null : (
        <Text style={[styles.celula, desktop ? styles.dEsporte : styles.colEsporte]} numberOfLines={1}>
          {item.esporte}
        </Text>
      )}
      {ocultarTurma ? null : (
        <Text style={[styles.celula, desktop ? styles.dTurma : styles.colTurma]} numberOfLines={2}>
          {item.turma}
        </Text>
      )}
      <Text style={[styles.celula, desktop ? styles.dTelefone : styles.colTelefone]} numberOfLines={1}>
        {item.telefone}
      </Text>
      <View style={[styles.dataCelula, desktop ? styles.dData : styles.colData]}>
        {posicao != null ? <Text style={styles.posicao}>{posicao}</Text> : null}
        <Text style={styles.celula} numberOfLines={1}>
          {formatarMatriculaEm(item.created_at)}
        </Text>
      </View>
      <View style={[styles.acoes, desktop ? styles.dAcoes : styles.colAcoes]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Editar ${item.nome}`}
          style={({ hovered }) => [styles.acao, hovered && styles.acaoHover]}
          onPress={() => onEditar(item)}
        >
          <Text style={[styles.acaoTexto, styles.acaoEditar]}>✎</Text>
        </Pressable>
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
          accessibilityLabel={`Gerar o aluno ${item.nome}`}
          style={({ hovered }) => [styles.acao, hovered && styles.acaoHover]}
          onPress={() => onGerar(item)}
        >
          <Text style={[styles.acaoTexto, styles.acaoEditar]}>➜</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function ListaEsperaScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const { user, ready } = useAuth();
  const { width } = useWindowDimensions();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [lista, setLista] = useState<ListaEspera[]>([]);
  const [esportes, setEsportes] = useState<Esporte[]>([]);
  const [turmas, setTurmas] = useState<Turma[]>([]);
  const [esporteId, setEsporteId] = useState('');
  const [turmaId, setTurmaId] = useState('');
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [editando, setEditando] = useState<ListaEspera | null>(null);
  const [excluindo, setExcluindo] = useState<ListaEspera | null>(null);
  const [gerando, setGerando] = useState<ListaEspera | null>(null);
  const [alerta, setAlerta] = useState<string | null>(null);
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
      const [eventoCarregado, espera, modalidades, turmasEvento] = await Promise.all([
        fetchEvento(eventosId),
        fetchListaEspera(eventosId),
        fetchEsportes(eventosId),
        fetchTurmas(eventosId),
      ]);
      setEvento(eventoCarregado);
      setLista(espera);
      setEsportes(modalidades);
      setTurmas(turmasEvento);
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setCarregando(false);
    }
  }, [eventosId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const turmasDoFiltro = useMemo(() => {
    const escolhidas = esporteId ? turmas.filter((item) => item.esportes_id === Number(esporteId)) : turmas;
    return [...escolhidas].sort((a, b) => a.turma.localeCompare(b.turma, 'pt-BR'));
  }, [esporteId, turmas]);

  const visiveis = useMemo(() => {
    const dropdownPreenchido = Boolean(esporteId || turmaId);
    const termo = dropdownPreenchido ? '' : normalizar(busca.trim());
    const esporteNumero = esporteId ? Number(esporteId) : 0;
    const turmaNumero = turmaId ? Number(turmaId) : 0;

    return lista.filter((item) => {
      if (esporteNumero && item.esportes_id !== esporteNumero) {
        return false;
      }

      if (turmaNumero && item.turmas_id !== turmaNumero) {
        return false;
      }

      if (!termo) {
        return true;
      }

      return normalizar(item.nome).includes(termo);
    }).sort(compararEntrada);
  }, [busca, esporteId, lista, turmaId]);

  const posicoes = useMemo(() => {
    const mapa = new Map<number, number>();
    if (!esporteId || !turmaId) {
      return mapa;
    }

    const esporteNumero = Number(esporteId);
    const turmaNumero = Number(turmaId);
    const fila = lista
      .filter((item) => item.esportes_id === esporteNumero && item.turmas_id === turmaNumero)
      .sort(compararEntrada);
    fila.forEach((item, indice) => mapa.set(item.id, indice + 1));
    return mapa;
  }, [esporteId, lista, turmaId]);

  function escolherEsporte(valor: string) {
    setEsporteId(valor);
    if (!valor) {
      return;
    }

    const turmaAtual = turmas.find((item) => item.id === Number(turmaId));
    if (turmaAtual && turmaAtual.esportes_id !== Number(valor)) {
      setTurmaId('');
    }
  }

  async function salvarEdicao(esporte: Esporte, turma: Turma) {
    if (!editando || salvando) {
      return;
    }

    if (esporte.id === editando.esportes_id && turma.id === editando.turmas_id) {
      setEditando(null);
      return;
    }

    setSalvando(true);
    setErro(null);

    try {
      await alterarListaEspera({ item: editando, esporte, turma });
      setLista((atual) =>
        atual.map((item) =>
          item.id === editando.id
            ? {
                ...item,
                esportes_id: esporte.id,
                turmas_id: turma.id,
                esporte: esporte.esporte,
                turma: turma.turma,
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

  async function confirmarGeracao() {
    if (!gerando || salvando) {
      return;
    }

    setSalvando(true);
    setErro(null);

    try {
      await gerarAlunoDaEspera(gerando.id);
      const atual = await fetchListaEsperaItem(gerando.id);
      if (!atual || atual.excluir) {
        setLista((itens) => itens.filter((item) => item.id !== gerando.id));
      }
      setGerando(null);
    } catch (caught) {
      setGerando(null);
      setAlerta(mensagemAlerta(caught));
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
      await excluirListaEspera(excluindo.id);
      setLista((atual) => atual.filter((item) => item.id !== excluindo.id));
      setExcluindo(null);
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setSalvando(false);
    }
  }

  const ocultarModalidade = Boolean(esporteId);
  const ocultarTurma = Boolean(turmaId);
  const rolando = width < LARGURA_MINIMA;
  const larguraTabela = rolando ? LARGURA_MINIMA : Math.max(280, width - 72);
  const colunasOcultas =
    ocultarModalidade || ocultarTurma ? larguraColunasOcultas(larguraTabela, ocultarModalidade, ocultarTurma) : 0;
  const larguraMinima =
    colunasOcultas > 0 ? Math.max(280, larguraTabela - colunasOcultas) : LARGURA_MINIMA;
  const maxWidthCard = colunasOcultas > 0 && !rolando ? Math.max(320, width - 32 - colunasOcultas) : undefined;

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
              <Text style={styles.titulo}>Lista de Espera</Text>
            </View>
            <Text style={styles.total}>Total : {visiveis.length}</Text>
          </View>

          <View style={styles.filtros}>
            <View style={styles.filtro}>
              <Dropdown
                value={esporteId}
                placeholder="Selecione a Modalidade"
                options={esportes.map((item) => ({ value: String(item.id), label: item.esporte }))}
                onChange={escolherEsporte}
              />
            </View>
            <View style={styles.filtro}>
              <Dropdown
                value={turmaId}
                placeholder="Selecione a turma..."
                options={turmasDoFiltro.map((item) => ({ value: String(item.id), label: item.turma }))}
                onChange={setTurmaId}
              />
            </View>
            {esporteId || turmaId ? null : (
              <TextInput
                value={busca}
                onChangeText={setBusca}
                placeholder="Procurar por nome..."
                placeholderTextColor={colors.placeholder}
                style={styles.busca}
                autoCapitalize="none"
                autoCorrect={false}
              />
            )}
          </View>

          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          {erro && !editando && !excluindo && !gerando ? <Text style={styles.erro}>{erro}</Text> : null}

          <ListaHorizontal larguraMinima={larguraMinima}>
            <View style={[styles.tabela, styles.tabelaCheia]}>
              <FlatList
                data={carregando ? [] : visiveis}
                keyExtractor={(item) => String(item.id)}
                ListHeaderComponent={
                  <Cabeca desktop ocultarModalidade={ocultarModalidade} ocultarTurma={ocultarTurma} />
                }
                stickyHeaderIndices={[0]}
                renderItem={({ item }) => (
                  <Linha
                    item={item}
                    desktop
                    ocultarModalidade={ocultarModalidade}
                    ocultarTurma={ocultarTurma}
                    posicao={ocultarModalidade && ocultarTurma ? (posicoes.get(item.id) ?? null) : null}
                    onEditar={setEditando}
                    onExcluir={setExcluindo}
                    onGerar={setGerando}
                  />
                )}
                style={styles.lista}
                initialNumToRender={24}
                maxToRenderPerBatch={40}
                windowSize={9}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={
                  carregando ? null : <Text style={styles.vazio}>Nenhum registro na lista de espera.</Text>
                }
              />
            </View>
          </ListaHorizontal>
        </View>
      </View>

      <EditarTurmaModal
        registro={editando}
        titulo={editando?.nome ?? ''}
        esportes={esportes}
        turmas={turmas}
        erro={editando ? erro : null}
        salvando={salvando}
        onClose={() => setEditando(null)}
        onSave={(esporte, turma) => void salvarEdicao(esporte, turma)}
      />
      <ExcluirRegistroModal
        aberto={excluindo != null}
        mensagem={`Excluir ${excluindo?.nome ?? ''} da lista de espera?`}
        erro={excluindo ? erro : null}
        salvando={salvando}
        onClose={() => setExcluindo(null)}
        onConfirm={() => void confirmarExclusao()}
      />
      <Modal visible={gerando != null} transparent animationType="fade" onRequestClose={() => setGerando(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitulo}>Gerar o aluno</Text>
            <Text style={styles.aviso}>
              Gerar o aluno {gerando?.nome} na turma {gerando?.turma}?
            </Text>
            <View style={styles.modalAcoes}>
              <Pressable
                accessibilityRole="button"
                style={({ hovered, pressed }) => [styles.outline, (hovered || pressed) && styles.outlineHover]}
                onPress={() => setGerando(null)}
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
                onPress={() => void confirmarGeracao()}
              >
                <Text style={styles.confirmarTexto}>{salvando ? 'Gerando...' : 'Gerar'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <Modal visible={alerta != null} transparent animationType="fade" onRequestClose={() => setAlerta(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitulo}>Alerta</Text>
            <Text style={styles.aviso}>{alerta}</Text>
            <View style={styles.modalAcoes}>
              <Pressable
                accessibilityRole="button"
                style={({ hovered, pressed }) => [styles.confirmar, (hovered || pressed) && styles.confirmarHover]}
                onPress={() => setAlerta(null)}
              >
                <Text style={styles.confirmarTexto}>Fechar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
    flexShrink: 0,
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
  filtros: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  filtro: {
    width: 400,
    flexGrow: 0,
    flexShrink: 0,
  },
  busca: {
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
  dNome: {
    flexGrow: FLEX_NOME,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  dEsporte: {
    flexGrow: FLEX_MODALIDADE,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
    textAlign: 'left',
  },
  dTurma: {
    flexGrow: FLEX_TURMA,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
    textAlign: 'left',
  },
  dTelefone: {
    flexGrow: FLEX_TELEFONE,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    textAlign: 'center',
  },
  dData: {
    flexGrow: FLEX_DATA,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    textAlign: 'center',
  },
  dataCelula: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  posicao: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  dAcoes: {
    width: 140,
    flexShrink: 0,
    textAlign: 'center',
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
    minHeight: 40,
  },
  celula: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 14,
  },
  colNome: {
    width: 250,
    paddingRight: 8,
  },
  colEsporte: {
    width: 160,
    paddingRight: 8,
    textAlign: 'left',
  },
  colTurma: {
    width: 320,
    paddingRight: 8,
    textAlign: 'left',
  },
  colTelefone: {
    width: 160,
    textAlign: 'center',
  },
  colData: {
    width: 150,
    textAlign: 'center',
  },
  colAcoes: {
    width: 140,
    textAlign: 'center',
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
  acaoTexto: {
    fontSize: 22,
    fontWeight: '700',
  },
  acaoEditar: {
    color: colors.primary,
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
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 12,
  },
  modalTitulo: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  aviso: {
    color: colors.text,
    fontSize: 16,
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
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  desabilitado: {
    opacity: 0.6,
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
});
