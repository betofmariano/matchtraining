import Feather from '@expo/vector-icons/Feather';
import Ionicons from '@expo/vector-icons/Ionicons';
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
import { colors, fonts, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import {
  alterarModalidadeDaInscricao,
  excluirModalidadeDaInscricao,
  fetchEsportes,
  fetchEvento,
  fetchInscritos,
  fetchInscritosModalidades,
  fetchTurmas,
  enviarConfirmacaoInscricao,
  fetchInscricaoModalidade,
  gerarAlunoDaModalidade,
} from '@/services/matricula-service';
import type { Esporte, Evento, InscricaoModalidade, Turma } from '@/types/matricula';
import { telefoneLimpoValido, toTelefoneLimpo } from '@/utils/phone';
import { formatarMatriculaEm } from '@/utils/relatorio-data';

function normalizar(valor: string) {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

type ColunaOrdem = 'inscrito' | 'titular' | 'data';

const LARGURA_MINIMA = 1200;
const FLEX_INSCRITO = 1.2;
const FLEX_TITULAR = 1.2;
const FLEX_MODALIDADE = 0.9;
const FLEX_TURMA = 1.6;
const FLEX_TOTAL = FLEX_INSCRITO + FLEX_TITULAR + FLEX_MODALIDADE + FLEX_TURMA;
const LARGURA_FIXA = 16 + 148 + 148 + 64;

function larguraColunasOcultas(larguraTabela: number, ocultarModalidade: boolean) {
  const flexOculto = FLEX_TURMA + (ocultarModalidade ? FLEX_MODALIDADE : 0);
  const flexEspaco = Math.max(0, larguraTabela - LARGURA_FIXA);
  return Math.round((flexEspaco * flexOculto) / FLEX_TOTAL);
}

function alternarOrdem(atual: { coluna: ColunaOrdem; direcao: 'asc' | 'desc' }, coluna: ColunaOrdem) {
  if (atual.coluna === coluna) {
    return { coluna, direcao: atual.direcao === 'asc' ? 'desc' : 'asc' } as const;
  }

  return { coluna, direcao: coluna === 'data' ? 'desc' : 'asc' } as const;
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

function urlConversa(telefone: string): string | null {
  const limpo = toTelefoneLimpo(telefone);
  if (!telefoneLimpoValido(limpo)) {
    return null;
  }
  return `https://wa.me/55${limpo}`;
}

function Linha({
  item,
  onEditar,
  onExcluir,
  onGerar,
  onNotificar,
  onConsultar,
  ocultarModalidade,
  ocultarTurma,
}: {
  item: InscricaoModalidade;
  onEditar: (item: InscricaoModalidade) => void;
  onExcluir: (item: InscricaoModalidade) => void;
  onGerar: (item: InscricaoModalidade) => void;
  onNotificar: (item: InscricaoModalidade) => void;
  onConsultar: (item: InscricaoModalidade) => void;
  ocultarModalidade: boolean;
  ocultarTurma: boolean;
}) {
  return (
    <View style={styles.linha}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Notificações de ${item.matriculado}`}
        style={styles.colInscrito}
        onPress={() => onNotificar(item)}
      >
        <Text style={[styles.celula, styles.nomeLink]} numberOfLines={1}>
          {item.matriculado}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Consultar ${item.titular}`}
        style={styles.colTitular}
        onPress={() => onConsultar(item)}
      >
        <Text style={[styles.celula, styles.nomeLink]} numberOfLines={1}>
          {item.titular}
        </Text>
      </Pressable>
      {ocultarModalidade ? null : (
        <Text style={[styles.celula, styles.colEsporte]} numberOfLines={1}>
          {item.esporte}
        </Text>
      )}
      {ocultarTurma ? null : (
        <Text style={[styles.celula, styles.colTurma]} numberOfLines={2}>
          {item.turma}
        </Text>
      )}
      <Text style={[styles.celula, styles.colData, styles.centro]} numberOfLines={1}>
        {formatarMatriculaEm(item.created_at)}
      </Text>
      <View style={[styles.acoes, styles.colAcoes]}>
        {item.gerado ? null : (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Editar ${item.matriculado}`}
              style={({ hovered }) => [styles.acao, hovered && styles.acaoHover]}
              onPress={() => onEditar(item)}
            >
              <Text style={styles.acaoTexto}>✎</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Excluir ${item.matriculado}`}
              style={({ hovered }) => [styles.acao, hovered && styles.acaoPerigo]}
              onPress={() => onExcluir(item)}
            >
              <Feather name="trash-2" size={22} color={colors.danger} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Gerar o aluno ${item.matriculado}`}
              style={({ hovered }) => [styles.acao, hovered && styles.acaoHover]}
              onPress={() => onGerar(item)}
            >
              <Text style={styles.acaoTexto}>➜</Text>
            </Pressable>
          </>
        )}
      </View>
      <View style={[styles.colConf, styles.conf]}>
        <View style={[styles.caixa, item.confParticipacao && styles.caixaOn]}>
          {item.confParticipacao ? <Text style={styles.marca}>✓</Text> : null}
        </View>
      </View>
    </View>
  );
}

export default function InscritosModalidadesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const { user, ready } = useAuth();
  const { width } = useWindowDimensions();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [lista, setLista] = useState<InscricaoModalidade[]>([]);
  const [esportes, setEsportes] = useState<Esporte[]>([]);
  const [turmas, setTurmas] = useState<Turma[]>([]);
  const [modalidadeId, setModalidadeId] = useState('');
  const [turmaId, setTurmaId] = useState('');
  const [busca, setBusca] = useState('');
  const [somenteNaoGerados, setSomenteNaoGerados] = useState(false);
  const [somenteSemAviso, setSomenteSemAviso] = useState(false);
  const [ordenacao, setOrdenacao] = useState<{ coluna: ColunaOrdem; direcao: 'asc' | 'desc' }>({
    coluna: 'inscrito',
    direcao: 'asc',
  });
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [editando, setEditando] = useState<InscricaoModalidade | null>(null);
  const [editEsporteId, setEditEsporteId] = useState('');
  const [editTurmaId, setEditTurmaId] = useState('');
  const [excluindo, setExcluindo] = useState<InscricaoModalidade | null>(null);
  const [gerando, setGerando] = useState<InscricaoModalidade | null>(null);
  const [notificando, setNotificando] = useState<InscricaoModalidade | null>(null);
  const [cotas, setCotas] = useState<Map<number, { matricula: string; socioAtleta: boolean }>>(new Map());
  const [enviandoConfirmacao, setEnviandoConfirmacao] = useState(false);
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
      const [eventoCarregado, inscricoes, modalidades, turmasEvento, inscritos] = await Promise.all([
        fetchEvento(eventosId),
        fetchInscritosModalidades(eventosId),
        fetchEsportes(eventosId),
        fetchTurmas(eventosId),
        fetchInscritos(eventosId),
      ]);
      const porInscrito = new Map<number, { matricula: string; socioAtleta: boolean }>();
      for (const inscrito of inscritos) {
        const matricula = inscrito.matricula.trim();
        if (matricula) {
          porInscrito.set(inscrito.id, { matricula, socioAtleta: inscrito.socioAtleta });
        }
      }
      setEvento(eventoCarregado);
      setLista(inscricoes);
      setEsportes(modalidades);
      setTurmas(turmasEvento);
      setCotas(porInscrito);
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
    const escolhidas = modalidadeId
      ? turmas.filter((item) => item.esportes_id === Number(modalidadeId))
      : turmas;

    return [...escolhidas].sort((a, b) => a.turma.localeCompare(b.turma, 'pt-BR'));
  }, [modalidadeId, turmas]);

  const visiveis = useMemo(() => {
    const termo = normalizar(busca.trim());
    const esporteNumero = modalidadeId ? Number(modalidadeId) : 0;
    const turmaNumero = turmaId ? Number(turmaId) : 0;

    return lista
      .filter((item) => {
        if (esporteNumero && item.esportes_id !== esporteNumero) {
          return false;
        }

        if (turmaNumero && item.turmas_id !== turmaNumero) {
          return false;
        }

        if (somenteNaoGerados && item.gerado) {
          return false;
        }

        if (somenteSemAviso && item.confParticipacao) {
          return false;
        }

        if (!termo) {
          return true;
        }

        return normalizar(`${item.matriculado} ${item.titular}`).includes(termo);
      })
      .sort((a, b) => {
        if (ordenacao.coluna === 'data') {
          if (a.created_at == null && b.created_at == null) {
            return 0;
          }
          if (a.created_at == null) {
            return 1;
          }
          if (b.created_at == null) {
            return -1;
          }
          return ordenacao.direcao === 'desc' ? b.created_at - a.created_at : a.created_at - b.created_at;
        }

        const campo = ordenacao.coluna === 'inscrito' ? 'matriculado' : 'titular';
        const comparacao = normalizar(a[campo]).localeCompare(normalizar(b[campo]), 'pt-BR');
        return ordenacao.direcao === 'asc' ? comparacao : -comparacao;
      });
  }, [busca, lista, modalidadeId, ordenacao, somenteNaoGerados, somenteSemAviso, turmaId]);

  function escolherModalidade(valor: string) {
    setModalidadeId(valor);
    if (!valor) {
      return;
    }

    const turmaAtual = turmas.find((item) => item.id === Number(turmaId));
    if (turmaAtual && turmaAtual.esportes_id !== Number(valor)) {
      setTurmaId('');
    }
  }

  function abrirEdicao(item: InscricaoModalidade) {
    setEditando(item);
    setEditEsporteId(String(item.esportes_id || ''));
    setEditTurmaId(String(item.turmas_id || ''));
    setErro(null);
  }

  const turmasDaEdicao = useMemo(() => {
    const escolhidas = editEsporteId
      ? turmas.filter((item) => item.esportes_id === Number(editEsporteId))
      : [];

    if (
      editando &&
      editEsporteId === String(editando.esportes_id) &&
      !escolhidas.some((item) => item.id === editando.turmas_id)
    ) {
      return [
        {
          id: editando.turmas_id,
          turma: editando.turma,
          esportes_id: editando.esportes_id,
          eventos_id: editando.eventos_id,
          inscricaoLiberada: true,
          listaEspera: editando.listaEspera,
          observacao: '',
          esporte: editando.esporte,
          created_at: null,
        },
        ...escolhidas,
      ];
    }

    return escolhidas;
  }, [editEsporteId, editando, turmas]);

  async function salvarEdicao() {
    if (!editando || salvando) {
      return;
    }

    const esporte = esportes.find((item) => item.id === Number(editEsporteId));
    const turma = turmasDaEdicao.find((item) => item.id === Number(editTurmaId));

    if (!esporte || !turma) {
      setErro('Selecione a modalidade e a turma.');
      return;
    }

    if (esporte.id === editando.esportes_id && turma.id === editando.turmas_id) {
      setEditando(null);
      return;
    }

    setSalvando(true);
    setErro(null);

    try {
      await alterarModalidadeDaInscricao({ inscricaoId: editando.id, esporte, turma });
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

  async function confirmarExclusao() {
    if (!excluindo || salvando) {
      return;
    }

    setSalvando(true);
    setErro(null);

    try {
      await excluirModalidadeDaInscricao(excluindo.id);
      setLista((atual) => atual.filter((item) => item.id !== excluindo.id));
      setExcluindo(null);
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
      let falha: unknown = null;
      try {
        await gerarAlunoDaModalidade(gerando.id);
      } catch (caught) {
        falha = caught;
      }
      const confirmada = await fetchInscricaoModalidade(gerando.id);
      if (!confirmada?.gerado) {
        setErro(falha ? getSafeMessage(falha) : 'O aluno não foi gerado.');
        return;
      }
      setLista((atual) => atual.map((item) => (item.id === gerando.id ? { ...item, gerado: true } : item)));
      setGerando(null);
      if (falha) {
        setErro(getSafeMessage(falha));
      }
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setSalvando(false);
    }
  }

  async function enviarConfirmacao() {
    if (!notificando || enviandoConfirmacao) {
      return;
    }

    const inscricaoId = notificando.id;
    setEnviandoConfirmacao(true);
    try {
      await enviarConfirmacaoInscricao(inscricaoId);
      const atual = await fetchInscricaoModalidade(inscricaoId);
      setLista((itens) =>
        itens.map((item) =>
          item.id === inscricaoId
            ? { ...item, confParticipacao: atual?.confParticipacao ?? true }
            : item,
        ),
      );
      setNotificando(null);
    } catch (caught) {
      setNotificando(null);
      setAlerta(getSafeMessage(caught));
    } finally {
      setEnviandoConfirmacao(false);
    }
  }

  function abrirConversa() {
    if (!notificando) {
      return;
    }

    const url = urlConversa(notificando.telefoneLimpo || notificando.telefone);
    if (!url) {
      setNotificando(null);
      setAlerta('Este inscrito não tem um telefone válido para o WhatsApp.');
      return;
    }

    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function abrirConsulta(item: InscricaoModalidade) {
    const cota = cotas.get(item.inscritos_id);
    if (!cota) {
      setErro('Não foi possível abrir a consulta deste titular.');
      return;
    }

    router.push({
      pathname: '/evento/[eventosId]',
      params: {
        eventosId: String(eventosId),
        consulta: '1',
        matricula: cota.matricula,
        socioAtleta: cota.socioAtleta ? '1' : '0',
      },
    });
  }

  const turmaFiltrada = Boolean(turmaId);
  const rolando = width < LARGURA_MINIMA;
  const larguraTabela = rolando ? LARGURA_MINIMA : Math.max(280, width - 72);
  const colunasOcultas = turmaFiltrada ? larguraColunasOcultas(larguraTabela, Boolean(modalidadeId)) : 0;
  const larguraMinima = turmaFiltrada ? Math.max(280, larguraTabela - colunasOcultas) : LARGURA_MINIMA;
  const maxWidthCard = turmaFiltrada && !rolando ? Math.max(320, width - 32 - colunasOcultas) : undefined;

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
              <Text style={styles.titulo}>Lista de Inscritos / Modalidades</Text>
            </View>
            <Text style={styles.total}>Total : {visiveis.length}</Text>
          </View>

          <View style={styles.filtros}>
            <View style={styles.filtro}>
              <Dropdown
                value={modalidadeId}
                placeholder="Selecione a modalidade"
                options={esportes.map((item) => ({ value: String(item.id), label: item.esporte }))}
                onChange={escolherModalidade}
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
          </View>

          <View style={styles.buscaLinha}>
            <TextInput
              value={busca}
              onChangeText={setBusca}
              placeholder="Procurar por nome..."
              placeholderTextColor={colors.placeholder}
              style={styles.busca}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Caixa marcado={somenteNaoGerados} onPress={() => setSomenteNaoGerados((valor) => !valor)} label="Não gerados" />
            <Caixa marcado={somenteSemAviso} onPress={() => setSomenteSemAviso((valor) => !valor)} label="sem Aviso" />
          </View>

          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          {erro && !editando && !excluindo && !gerando ? <Text style={styles.erro}>{erro}</Text> : null}

          <ListaHorizontal larguraMinima={larguraMinima}>
            <View style={styles.tabela}>
              <FlatList
                data={carregando ? [] : visiveis}
                keyExtractor={(item) => String(item.id)}
                stickyHeaderIndices={[0]}
                ListHeaderComponent={
                  <View style={styles.cabeca}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Ordenar por inscrito"
                      style={styles.colInscrito}
                      onPress={() => setOrdenacao((atual) => alternarOrdem(atual, 'inscrito'))}
                    >
                      <Text style={styles.cabecaTexto} numberOfLines={1}>
                        Inscrito{ordenacao.coluna === 'inscrito' ? (ordenacao.direcao === 'asc' ? ' ↑' : ' ↓') : ''}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Ordenar por titular"
                      style={styles.colTitular}
                      onPress={() => setOrdenacao((atual) => alternarOrdem(atual, 'titular'))}
                    >
                      <Text style={styles.cabecaTexto} numberOfLines={1}>
                        Titular{ordenacao.coluna === 'titular' ? (ordenacao.direcao === 'asc' ? ' ↑' : ' ↓') : ''}
                      </Text>
                    </Pressable>
                    {modalidadeId ? null : (
                      <Text style={[styles.cabecaTexto, styles.colEsporte]}>Modalidade</Text>
                    )}
                    {turmaId ? null : <Text style={[styles.cabecaTexto, styles.colTurma]}>Turma</Text>}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Ordenar pela data de inscrição"
                      style={styles.colData}
                      onPress={() => setOrdenacao((atual) => alternarOrdem(atual, 'data'))}
                    >
                      <Text style={[styles.cabecaTexto, styles.centro]} numberOfLines={1}>
                        Data Inscrição{ordenacao.coluna === 'data' ? (ordenacao.direcao === 'asc' ? ' ↑' : ' ↓') : ''}
                      </Text>
                    </Pressable>
                    <Text style={[styles.cabecaTexto, styles.colAcoes]}>Ações</Text>
                    <Text style={[styles.cabecaTexto, styles.colConf, styles.centro]}>Aviso</Text>
                  </View>
                }
                renderItem={({ item }) => (
                  <Linha
                    item={item}
                    onEditar={abrirEdicao}
                    onExcluir={setExcluindo}
                    onGerar={setGerando}
                    onNotificar={setNotificando}
                    onConsultar={abrirConsulta}
                    ocultarModalidade={Boolean(modalidadeId)}
                    ocultarTurma={Boolean(turmaId)}
                  />
                )}
                style={styles.lista}
                initialNumToRender={24}
                maxToRenderPerBatch={40}
                windowSize={9}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={
                  carregando ? null : <Text style={styles.vazio}>Nenhuma inscrição encontrada.</Text>
                }
              />
            </View>
          </ListaHorizontal>
        </View>
      </View>

      <Modal visible={editando != null} transparent animationType="fade" onRequestClose={() => setEditando(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitulo}>Editar</Text>
            <Text style={styles.aviso}>{editando?.matriculado}</Text>
            <Dropdown
              label="Modalidade"
              value={editEsporteId}
              placeholder="Selecione a modalidade"
              options={esportes.map((item) => ({ value: String(item.id), label: item.esporte }))}
              onChange={(valor) => {
                setEditEsporteId(valor);
                setEditTurmaId('');
              }}
            />
            <Dropdown
              label="Turma"
              value={editTurmaId}
              placeholder="Selecione a turma..."
              disabled={!editEsporteId}
              options={turmasDaEdicao.map((item) => ({ value: String(item.id), label: item.turma }))}
              onChange={setEditTurmaId}
            />
            {erro ? <Text style={styles.erro}>{erro}</Text> : null}
            <View style={styles.modalAcoes}>
              <Pressable
                accessibilityRole="button"
                style={({ hovered, pressed }) => [styles.outline, (hovered || pressed) && styles.outlineHover]}
                onPress={() => setEditando(null)}
              >
                <Text style={styles.outlineTexto}>Cancelar</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={!editEsporteId || !editTurmaId || salvando}
                style={({ hovered, pressed }) => [
                  styles.confirmar,
                  (hovered || pressed) && styles.confirmarHover,
                  (!editEsporteId || !editTurmaId || salvando) && styles.desabilitado,
                ]}
                onPress={() => void salvarEdicao()}
              >
                <Text style={styles.confirmarTexto}>{salvando ? 'Salvando...' : 'Salvar'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={excluindo != null} transparent animationType="fade" onRequestClose={() => setExcluindo(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitulo}>Excluir</Text>
            <Text style={styles.aviso}>
              Excluir {excluindo?.matriculado} de {excluindo?.turma}?
            </Text>
            {erro ? <Text style={styles.erro}>{erro}</Text> : null}
            <View style={styles.modalAcoes}>
              <Pressable
                accessibilityRole="button"
                style={({ hovered, pressed }) => [styles.outline, (hovered || pressed) && styles.outlineHover]}
                onPress={() => setExcluindo(null)}
              >
                <Text style={styles.outlineTexto}>Cancelar</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={salvando}
                style={({ hovered, pressed }) => [
                  styles.perigo,
                  (hovered || pressed) && styles.perigoHover,
                  salvando && styles.desabilitado,
                ]}
                onPress={() => void confirmarExclusao()}
              >
                <Text style={styles.confirmarTexto}>{salvando ? 'Excluindo...' : 'Excluir'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={gerando != null} transparent animationType="fade" onRequestClose={() => setGerando(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitulo}>Gerar o aluno</Text>
            <Text style={styles.aviso}>
              Gerar o aluno {gerando?.matriculado} na turma {gerando?.turma}?
            </Text>
            {erro ? <Text style={styles.erro}>{erro}</Text> : null}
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
      <Modal visible={notificando != null} transparent animationType="fade" onRequestClose={() => setNotificando(null)}>
        <View style={styles.backdrop}>
          <View style={styles.notificacao}>
            <View style={styles.notificacaoLinha}>
              <Text style={styles.notificacaoRotulo}>Nome :</Text>
              <Text style={styles.notificacaoNome}>{notificando?.matriculado}</Text>
            </View>
            <Text style={styles.notificacaoRotulo}>Notificações:</Text>
            <View style={styles.notificacaoAcoes}>
              <Pressable
                accessibilityRole="button"
                style={({ hovered, pressed }) => [styles.fecharNotificacao, (hovered || pressed) && styles.fecharNotificacaoHover]}
                onPress={() => setNotificando(null)}
              >
                <Text style={styles.fecharNotificacaoTexto}>← Fechar</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Enviar confirmação"
                disabled={enviandoConfirmacao}
                style={({ hovered, pressed }) => [
                  styles.notificacaoBotao,
                  (hovered || pressed) && styles.notificacaoBotaoHover,
                  enviandoConfirmacao && styles.desabilitado,
                ]}
                onPress={() => void enviarConfirmacao()}
              >
                <Ionicons name="logo-whatsapp" size={28} color="#25D366" />
                <Text style={styles.notificacaoBotaoTexto}>
                  {enviandoConfirmacao ? 'Enviando...' : 'Confirmação'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Abrir conversa no WhatsApp"
                style={({ hovered, pressed }) => [styles.notificacaoBotao, (hovered || pressed) && styles.notificacaoBotaoHover]}
                onPress={abrirConversa}
              >
                <Ionicons name="logo-whatsapp" size={28} color="#25D366" />
                <Text style={styles.notificacaoBotaoTexto}>Conversar</Text>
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
    gap: 12,
    flexWrap: 'wrap',
  },
  filtro: {
    width: 400,
    flexGrow: 0,
    flexShrink: 0,
  },
  buscaLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    flexWrap: 'wrap',
  },
  busca: {
    width: '100%',
    maxWidth: 280,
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
    width: 20,
    height: 20,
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
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 14,
  },
  checkLabel: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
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
  colInscrito: {
    flexGrow: FLEX_INSCRITO,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  nomeLink: {
    color: colors.primary,
    fontWeight: '700',
  },
  colTitular: {
    flexGrow: FLEX_TITULAR,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  colEsporte: {
    flexGrow: FLEX_MODALIDADE,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  colTurma: {
    flexGrow: FLEX_TURMA,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  colData: {
    width: 148,
    flexGrow: 0,
    flexShrink: 0,
    alignItems: 'center',
  },
  colAcoes: {
    width: 148,
    flexShrink: 0,
    textAlign: 'center',
  },
  colConf: {
    width: 64,
    flexShrink: 0,
  },
  centro: {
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
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
  },
  conf: {
    alignItems: 'center',
    justifyContent: 'center',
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
  perigo: {
    minWidth: 120,
    backgroundColor: colors.danger,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  perigoHover: {
    backgroundColor: colors.dangerText,
  },
  desabilitado: {
    opacity: 0.5,
  },
  notificacao: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: 28,
    paddingVertical: 22,
    gap: 18,
    boxShadow: '0 12px 40px rgba(15, 23, 42, 0.18)',
  },
  notificacaoLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  notificacaoRotulo: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  notificacaoNome: {
    flex: 1,
    color: '#1E1B4B',
    fontSize: 18,
    fontWeight: '800',
  },
  notificacaoAcoes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    marginTop: 8,
  },
  fecharNotificacao: {
    minWidth: 118,
    height: 74,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  fecharNotificacaoHover: {
    backgroundColor: '#E5E7EB',
  },
  fecharNotificacaoTexto: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  notificacaoBotao: {
    width: 118,
    height: 74,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  notificacaoBotaoHover: {
    backgroundColor: '#F8FAFC',
    borderColor: '#94A3B8',
  },
  notificacaoBotaoTexto: {
    color: '#1E1B4B',
    fontSize: 14,
    fontWeight: '700',
  },
});
