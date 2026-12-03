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
  View,
} from 'react-native';
import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { ListaHorizontal } from '@/components/lista-horizontal';

import { IconeRelatorio } from '@/components/icone-relatorio';
import { ExcluirRegistroModal } from '@/components/relatorio-modais';
import { colors, fonts, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import {
  atualizarTitular,
  excluirTitular,
  fetchEvento,
  fetchInscritos,
  fetchTitulares,
  fetchTitularesSemInscritos,
} from '@/services/matricula-service';
import type { Evento, Inscrito, Titular } from '@/types/matricula';
import { formatNome, nomeCompletoValido } from '@/utils/nome';
import { maskTelefone, telefoneLimpoValido, toTelefoneLimpo } from '@/utils/phone';

function normalizar(valor: string) {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function Linha({
  item,
  podeExcluir,
  onEditar,
  onExcluir,
  onAbrir,
}: {
  item: Titular;
  podeExcluir: boolean;
  onEditar: (item: Titular) => void;
  onExcluir: (item: Titular) => void;
  onAbrir: (item: Titular) => void;
}) {
  return (
    <View style={styles.linha}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Consultar ${item.titular}`}
        style={styles.colTitular}
        onPress={() => onAbrir(item)}
      >
        <Text style={[styles.celula, styles.nomeLink]} numberOfLines={1}>
          {item.titular}
        </Text>
      </Pressable>
      <Text style={[styles.celula, styles.colCota]} numberOfLines={1}>
        {item.matricula}
      </Text>
      <Text style={[styles.celula, styles.colTelefone]} numberOfLines={1}>
        {item.telefone}
      </Text>
      <View style={styles.colAcoes}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Editar ${item.titular}`}
          style={({ hovered }) => [styles.acao, hovered && styles.acaoHover]}
          onPress={() => onEditar(item)}
        >
          <Feather name="edit-2" size={22} color={colors.primary} />
        </Pressable>
        {podeExcluir ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Excluir ${item.titular}`}
            style={({ hovered }) => [styles.acao, hovered && styles.acaoPerigo]}
            onPress={() => onExcluir(item)}
          >
            <Feather name="trash-2" size={22} color={colors.danger} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function EditarTitularModal({
  item,
  erro,
  salvando,
  onClose,
  onSave,
}: {
  item: Titular | null;
  erro: string | null;
  salvando: boolean;
  onClose: () => void;
  onSave: (dados: { nome: string; matricula: string; telefone: string }) => void;
}) {
  const [nome, setNome] = useState('');
  const [cota, setCota] = useState('');
  const [telefone, setTelefone] = useState('');

  useEffect(() => {
    setNome(item?.titular ?? '');
    setCota(item?.matricula ?? '');
    setTelefone(item ? maskTelefone(item.telefone) : '');
  }, [item]);

  return (
    <Modal visible={item != null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <Text style={styles.modalTitulo}>Editar titular</Text>
          <Text style={styles.rotulo}>Cota</Text>
          <TextInput
            value={cota}
            onChangeText={setCota}
            editable={!salvando}
            style={styles.campo}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.rotulo}>Nome</Text>
          <TextInput
            value={nome}
            onChangeText={setNome}
            editable={!salvando}
            style={styles.campo}
            autoCapitalize="words"
            autoCorrect={false}
          />
          <Text style={styles.rotulo}>Telefone</Text>
          <TextInput
            value={telefone}
            onChangeText={(valor) => setTelefone(maskTelefone(valor))}
            editable={!salvando}
            style={styles.campo}
            keyboardType="phone-pad"
            autoCorrect={false}
          />
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}
          <View style={styles.modalAcoes}>
            <Pressable
              accessibilityRole="button"
              disabled={salvando}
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
              onPress={() => onSave({ nome, matricula: cota, telefone })}
            >
              <Text style={styles.confirmarTexto}>{salvando ? 'Salvando...' : 'Salvar'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default function ListaTitularesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const { user, ready } = useAuth();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [lista, setLista] = useState<Titular[]>([]);
  const [semInscritos, setSemInscritos] = useState<Titular[]>([]);
  const [inscritos, setInscritos] = useState<Inscrito[]>([]);
  const [somenteSemInscritos, setSomenteSemInscritos] = useState(false);
  const [comInscrito, setComInscrito] = useState<Set<number>>(new Set());
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [pesquisando, setPesquisando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [editando, setEditando] = useState<Titular | null>(null);
  const [excluindo, setExcluindo] = useState<Titular | null>(null);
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
    setSomenteSemInscritos(false);
    setErro(null);

    try {
      const [eventoCarregado, titulares, inscritos] = await Promise.all([
        fetchEvento(eventosId),
        fetchTitulares(eventosId),
        fetchInscritos(eventosId),
      ]);
      setEvento(eventoCarregado);
      setLista(titulares);
      setInscritos(inscritos);
      setComInscrito(new Set(inscritos.map((item) => item.titulares_id)));
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setCarregando(false);
    }
  }, [eventosId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const base = somenteSemInscritos ? semInscritos : lista;

  const visiveis = useMemo(() => {
    const termo = normalizar(busca.trim());

    if (!termo) {
      return base;
    }

    return base.filter(
      (item) => normalizar(item.titular).includes(termo) || normalizar(item.matricula).includes(termo),
    );
  }, [base, busca]);

  async function mostrarSemInscritos() {
    if (somenteSemInscritos) {
      setSomenteSemInscritos(false);
      setErro(null);
      return;
    }

    if (!Number.isFinite(eventosId) || eventosId <= 0) {
      return;
    }

    setCarregando(true);
    setPesquisando(true);
    setErro(null);

    try {
      const encontrados = await fetchTitularesSemInscritos(eventosId);
      setSemInscritos(encontrados);
      setSomenteSemInscritos(true);
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setCarregando(false);
      setPesquisando(false);
    }
  }

  function aplicarTitular(anterior: Titular, atualizado: Titular) {
    const telefoneAnterior = toTelefoneLimpo(anterior.telefoneLimpo) || toTelefoneLimpo(anterior.telefone);
    const trocar = (item: Titular) => (item.id === atualizado.id ? atualizado : item);
    setLista((atual) => atual.map(trocar));
    setSemInscritos((atual) => atual.map(trocar));
    setInscritos((atual) =>
      atual.map((item) => {
        if (item.titulares_id !== atualizado.id) {
          return item;
        }

        const telefoneDoInscrito = toTelefoneLimpo(item.telefoneLimpo) || toTelefoneLimpo(item.telefone);
        const acompanhaTelefone = telefoneDoInscrito === telefoneAnterior;

        return {
          ...item,
          titular: atualizado.titular,
          matricula: atualizado.matricula,
          telefone: acompanhaTelefone ? atualizado.telefone : item.telefone,
          telefoneLimpo: acompanhaTelefone ? atualizado.telefoneLimpo : item.telefoneLimpo,
        };
      }),
    );
  }

  async function salvarEdicao(dados: { nome: string; matricula: string; telefone: string }) {
    if (!editando || salvando) {
      return;
    }

    const nome = formatNome(dados.nome);
    const matricula = dados.matricula.trim();
    const telefone = maskTelefone(dados.telefone);

    if (!matricula) {
      setErro('Informe o número da cota.');
      return;
    }

    if (!nomeCompletoValido(nome)) {
      setErro('Informe o nome completo do titular.');
      return;
    }

    if (!telefoneLimpoValido(telefone)) {
      setErro('Informe o telefone com DDD. O DDD 55 é aceito; o código do país 55 não entra no campo novo.');
      return;
    }

    const igual =
      nome === editando.titular.trim() &&
      matricula === editando.matricula.trim() &&
      toTelefoneLimpo(telefone) === toTelefoneLimpo(editando.telefone);

    if (igual) {
      setEditando(null);
      setErro(null);
      return;
    }

    setSalvando(true);
    setErro(null);

    try {
      await atualizarTitular({
        titular: editando,
        nome,
        telefone,
        matricula,
        inscritos,
      });
      aplicarTitular(editando, {
        ...editando,
        titular: nome,
        matricula,
        telefone,
        telefoneLimpo: toTelefoneLimpo(telefone),
      });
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
      await excluirTitular(excluindo);
      setLista((atual) => atual.filter((item) => item.id !== excluindo.id));
      setSemInscritos((atual) => atual.filter((item) => item.id !== excluindo.id));
      setExcluindo(null);
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setSalvando(false);
    }
  }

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
              <Text style={styles.titulo}>Lista de Titulares</Text>
            </View>
            <Text style={styles.total}>Total : {visiveis.length}</Text>
          </View>
          <View style={styles.filtros}>
            <TextInput
              value={busca}
              onChangeText={setBusca}
              placeholder="Procurar por nome ou cota"
              placeholderTextColor={colors.placeholder}
              style={styles.busca}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel="Filtrar Titulares vazios"
              accessibilityState={{ checked: somenteSemInscritos }}
              disabled={carregando}
              onPress={() => void mostrarSemInscritos()}
              style={({ hovered }) => [styles.opcao, hovered && styles.opcaoHover, carregando && styles.filtroDesabilitado]}
            >
              <View style={[styles.caixa, somenteSemInscritos && styles.caixaOn]}>
                {somenteSemInscritos ? <Text style={styles.marca}>✓</Text> : null}
              </View>
              <Text style={styles.opcaoTexto}>Filtrar Titulares vazios</Text>
            </Pressable>
          </View>
          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          {pesquisando ? <Text style={styles.aguarde}>Aguarde a pesquisa.</Text> : null}
          {erro && !editando && !excluindo ? <Text style={styles.erro}>{erro}</Text> : null}

          <ListaHorizontal>
            <View style={styles.tabela}>
              <FlatList
                data={carregando ? [] : visiveis}
                keyExtractor={(item) => String(item.id)}
                stickyHeaderIndices={[0]}
                ListHeaderComponent={
                  <View style={styles.cabeca}>
                    <Text style={[styles.cabecaTexto, styles.colTitular]}>Titular</Text>
                    <Text style={[styles.cabecaTexto, styles.colCota]}>Cota</Text>
                    <Text style={[styles.cabecaTexto, styles.colTelefone]}>Telefone</Text>
                    <View style={styles.colAcoes} />
                  </View>
                }
                renderItem={({ item }) => (
                  <Linha
                    item={item}
                    podeExcluir={somenteSemInscritos || !comInscrito.has(item.id)}
                    onEditar={(titular) => {
                      setErro(null);
                      setEditando(titular);
                    }}
                    onExcluir={setExcluindo}
                    onAbrir={(titular) =>
                      router.push({
                        pathname: '/evento/[eventosId]',
                        params: {
                          eventosId: String(eventosId),
                          consulta: '1',
                          matricula: titular.matricula,
                          socioAtleta: titular.socioAtleta ? '1' : '0',
                        },
                      })
                    }
                  />
                )}
                style={styles.lista}
                initialNumToRender={24}
                maxToRenderPerBatch={40}
                windowSize={9}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={
                  carregando ? null : (
                    <Text style={styles.vazio}>
                      {somenteSemInscritos ? 'Nenhum titular sem inscritos.' : 'Nenhum titular encontrado.'}
                    </Text>
                  )
                }
              />
            </View>
          </ListaHorizontal>
        </View>
      </View>
      <EditarTitularModal
        item={editando}
        erro={editando ? erro : null}
        salvando={salvando}
        onClose={() => {
          if (!salvando) {
            setEditando(null);
            setErro(null);
          }
        }}
        onSave={(dados) => void salvarEdicao(dados)}
      />
      <ExcluirRegistroModal
        aberto={excluindo != null}
        mensagem={
          excluindo ? `Excluir o registro de ${excluindo.titular} na tabela de titulares?` : ''
        }
        erro={erro}
        salvando={salvando}
        onClose={() => {
          if (!salvando) {
            setExcluindo(null);
            setErro(null);
          }
        }}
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
    maxWidth: 800,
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
    alignSelf: 'center',
    width: '100%',
    maxWidth: 720,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  opcao: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 8,
    minHeight: 36,
  },
  opcaoHover: {
    opacity: 0.8,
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
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 16,
  },
  opcaoTexto: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  filtroDesabilitado: {
    opacity: 0.6,
  },
  busca: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 180,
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
    minWidth: 0,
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
  nomeLink: {
    color: colors.primary,
    fontWeight: '700',
  },
  colTitular: {
    flexGrow: 2.4,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  colCota: {
    flexGrow: 0.7,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  colTelefone: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  colAcoes: {
    width: 96,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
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
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modal: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 8,
  },
  modalTitulo: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 4,
  },
  rotulo: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  campo: {
    fontFamily: fonts.sans,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  modalAcoes: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginTop: 8,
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
  vazio: {
    fontFamily: fonts.sans,
    color: colors.textMuted,
    textAlign: 'center',
    padding: 16,
  },
  aguarde: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  erro: {
    color: colors.dangerText,
    textAlign: 'center',
  },
});
