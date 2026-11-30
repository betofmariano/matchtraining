import Feather from '@expo/vector-icons/Feather';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { ListaHorizontal } from '@/components/lista-horizontal';

import { DateField } from '@/components/date-field';
import { Dropdown } from '@/components/dropdown';
import { EditarTurmaModal, ExcluirRegistroModal } from '@/components/relatorio-modais';
import { colors, fonts, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import {
  alterarAula,
  excluirAula,
  fetchAulas,
  fetchEsportes,
  fetchEvento,
  fetchTurmas,
} from '@/services/matricula-service';
import type { Aula, Esporte, Evento, Turma } from '@/types/matricula';
import { diaDaAula, formatarDataAula, hojeIso } from '@/utils/relatorio-data';

function Cabeca({ desktop }: { desktop: boolean }) {
  const medida = desktop ? styles.dMedida : styles.colMedida;
  const flag = desktop ? styles.dFlag : styles.colFlag;

  return (
    <View style={styles.cabeca}>
      <Text style={[styles.cabecaTexto, desktop ? styles.dEsporte : styles.colEsporte]}>Modalidade</Text>
      <Text style={[styles.cabecaTexto, desktop ? styles.dTurma : styles.colTurma]}>Turma</Text>
      <Text style={[styles.cabecaTexto, desktop ? styles.dData : styles.colData]}>Data</Text>
      <Text style={[styles.cabecaTexto, medida]}>Alunos</Text>
      <Text style={[styles.cabecaTexto, medida]}>Pres</Text>
      <Text style={[styles.cabecaTexto, medida]}>Just</Text>
      <Text style={[styles.cabecaTexto, flag]}>Lista</Text>
      <Text style={[styles.cabecaTexto, flag]}>Cont</Text>
      <Text style={[styles.cabecaTexto, desktop ? styles.dId : styles.colId]}>ID</Text>
      <Text style={[styles.cabecaTexto, desktop ? styles.dAcoes : styles.colAcoes]}>Ações</Text>
    </View>
  );
}

function Linha({
  item,
  desktop,
  onEditar,
  onExcluir,
}: {
  item: Aula;
  desktop: boolean;
  onEditar: (item: Aula) => void;
  onExcluir: (item: Aula) => void;
}) {
  return (
    <View style={styles.linha}>
      <Text style={[styles.celula, desktop ? styles.dEsporte : styles.colEsporte]} numberOfLines={1}>
        {item.esporte}
      </Text>
      <Text style={[styles.celula, desktop ? styles.dTurma : styles.colTurma]} numberOfLines={2}>
        {item.turma}
      </Text>
      <Text style={[styles.celula, desktop ? styles.dData : styles.colData]} numberOfLines={1}>
        {formatarDataAula(item)}
      </Text>
      <Text style={[styles.celula, desktop ? styles.dMedida : styles.colMedida]}>{item.totalAlunos}</Text>
      <Text style={[styles.celula, desktop ? styles.dMedida : styles.colMedida]}>{item.totalPresentes}</Text>
      <Text style={[styles.celula, desktop ? styles.dMedida : styles.colMedida]}>{item.faltasJustificadas}</Text>
      <Text
        accessibilityLabel={item.listaPresenca ? 'Lista gerada' : 'Lista não gerada'}
        style={[styles.celula, styles.tick, desktop ? styles.dFlag : styles.colFlag]}
      >
        {item.listaPresenca ? '✓' : ''}
      </Text>
      <Text
        accessibilityLabel={item.contagemFeita ? 'Contagem feita' : 'Contagem não feita'}
        style={[styles.celula, styles.tick, desktop ? styles.dFlag : styles.colFlag]}
      >
        {item.contagemFeita ? '✓' : ''}
      </Text>
      <Text style={[styles.celula, desktop ? styles.dId : styles.colId]}>{item.id}</Text>
      <View style={[styles.acoes, desktop ? styles.dAcoes : styles.colAcoes]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Editar aula ${item.id}`}
          style={({ hovered }) => [styles.acao, hovered && styles.acaoHover]}
          onPress={() => onEditar(item)}
        >
          <Text style={[styles.acaoTexto, styles.acaoEditar]}>✎</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Excluir aula ${item.id}`}
          style={({ hovered }) => [styles.acao, hovered && styles.acaoPerigo]}
          onPress={() => onExcluir(item)}
        >
          <Feather name="trash-2" size={15} color={colors.danger} />
        </Pressable>
      </View>
    </View>
  );
}

export default function ListaAulasScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const { user, ready } = useAuth();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [lista, setLista] = useState<Aula[]>([]);
  const [esportes, setEsportes] = useState<Esporte[]>([]);
  const [turmas, setTurmas] = useState<Turma[]>([]);
  const [esporteId, setEsporteId] = useState('');
  const [turmaId, setTurmaId] = useState('');
  const [apartir, setApartir] = useState(hojeIso);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [editando, setEditando] = useState<Aula | null>(null);
  const [excluindo, setExcluindo] = useState<Aula | null>(null);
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
      const [eventoCarregado, aulas, modalidades, turmasEvento] = await Promise.all([
        fetchEvento(eventosId),
        fetchAulas(eventosId),
        fetchEsportes(eventosId),
        fetchTurmas(eventosId),
      ]);
      setEvento(eventoCarregado);
      setLista(aulas);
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
    const esporteNumero = esporteId ? Number(esporteId) : 0;
    const turmaNumero = turmaId ? Number(turmaId) : 0;
    const diaMinimo = /^\d{4}-\d{2}-\d{2}$/.test(apartir) ? apartir : null;

    return lista.filter((item) => {
      if (esporteNumero && item.esportes_id !== esporteNumero) {
        return false;
      }

      if (turmaNumero && item.turmas_id !== turmaNumero) {
        return false;
      }

      if (!diaMinimo) {
        return true;
      }

      const dia = diaDaAula(item);
      return Boolean(dia) && dia >= diaMinimo;
    });
  }, [apartir, esporteId, lista, turmaId]);

  const totais = useMemo(
    () => ({
      aulas: visiveis.length,
      naLista: visiveis.reduce((soma, item) => soma + item.totalAlunos, 0),
      presentes: visiveis.reduce((soma, item) => soma + item.totalPresentes, 0),
    }),
    [visiveis],
  );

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
      await alterarAula({ item: editando, esporte, turma });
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
      await excluirAula(excluindo.id);
      setLista((atual) => atual.filter((item) => item.id !== excluindo.id));
      setExcluindo(null);
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setSalvando(false);
    }
  }

  const aulaEditando = editando
    ? {
        esportes_id: editando.esportes_id,
        turmas_id: editando.turmas_id,
        esporte: editando.esporte,
        turma: editando.turma,
        eventos_id: editando.eventos_id,
      }
    : null;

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
          <Text style={styles.titulo}>Programação de aulas</Text>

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
          </View>

          <View style={styles.dataLinha}>
            <Text style={styles.dataLabel}>A partir de</Text>
            <DateField label="A partir de" value={apartir} onChange={setApartir} />
          </View>

          <View style={styles.totais}>
            <Text style={styles.total}>Total Aulas : {totais.aulas}</Text>
            <Text style={styles.total}>Total na Lista : {totais.naLista}</Text>
            <Text style={styles.total}>Total Presentes : {totais.presentes}</Text>
          </View>

          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          {erro && !editando && !excluindo ? <Text style={styles.erro}>{erro}</Text> : null}

          <ListaHorizontal>
            <View style={[styles.tabela, styles.tabelaCheia]}>
              <FlatList
                data={carregando ? [] : visiveis}
                keyExtractor={(item) => String(item.id)}
                ListHeaderComponent={<Cabeca desktop />}
                stickyHeaderIndices={[0]}
                renderItem={({ item }) => (
                  <Linha item={item} desktop onEditar={setEditando} onExcluir={setExcluindo} />
                )}
                style={styles.lista}
                initialNumToRender={24}
                maxToRenderPerBatch={40}
                windowSize={9}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={carregando ? null : <Text style={styles.vazio}>Nenhuma aula encontrada.</Text>}
              />
            </View>
          </ListaHorizontal>
        </View>
      </View>

      <EditarTurmaModal
        registro={aulaEditando}
        titulo={editando ? `${editando.esporte} · ${formatarDataAula(editando)}` : ''}
        esportes={esportes}
        turmas={turmas}
        erro={editando ? erro : null}
        salvando={salvando}
        onClose={() => setEditando(null)}
        onSave={(esporte, turma) => void salvarEdicao(esporte, turma)}
      />
      <ExcluirRegistroModal
        aberto={excluindo != null}
        mensagem={
          excluindo
            ? `Excluir a aula ${excluindo.id} de ${excluindo.esporte} em ${formatarDataAula(excluindo)}?`
            : ''
        }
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
    paddingHorizontal: 16,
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
  titulo: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  total: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  totais: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  filtros: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },
  filtro: {
    flexGrow: 1,
    flexBasis: 280,
  },
  dataLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dataLabel: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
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
  dEsporte: {
    flexGrow: 1.4,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  dTurma: {
    flexGrow: 2.2,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
    textAlign: 'left',
  },
  dData: {
    flexGrow: 0.8,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    textAlign: 'center',
  },
  dMedida: {
    flexGrow: 0.45,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    textAlign: 'center',
  },
  dFlag: {
    flexGrow: 0.35,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    textAlign: 'center',
  },
  dId: {
    flexGrow: 0.4,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    textAlign: 'center',
  },
  dAcoes: {
    width: 72,
    flexShrink: 0,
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
  colEsporte: {
    width: 190,
    paddingRight: 8,
  },
  colTurma: {
    width: 360,
    paddingRight: 8,
    textAlign: 'left',
  },
  colData: {
    width: 120,
    textAlign: 'center',
  },
  colMedida: {
    width: 64,
    textAlign: 'center',
  },
  colFlag: {
    width: 52,
    textAlign: 'center',
  },
  tick: {
    fontWeight: '800',
    color: colors.primary,
  },
  colId: {
    width: 72,
    textAlign: 'center',
  },
  colAcoes: {
    width: 88,
  },
  acoes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  acao: {
    width: 32,
    height: 32,
    borderRadius: 16,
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
    fontSize: 16,
    fontWeight: '700',
  },
  acaoEditar: {
    color: colors.primary,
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
