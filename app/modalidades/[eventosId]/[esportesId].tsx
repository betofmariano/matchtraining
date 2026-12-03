import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { BarraProfessor } from '@/components/barra-professor';
import { Dropdown } from '@/components/dropdown';
import { colors, fonts, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { fetchEventoGestores, gestorDaModalidade, gestorDoEvento } from '@/services/usuarios';
import { getSafeMessage } from '@/services/api';
import {
  cancelarAula,
  desfazerCancelamentoAula,
  excluirListaPresenca,
  fetchAlunosTurma,
  fetchAulasTurma,
  fetchEsporte,
  fetchEvento,
  fetchChamada,
  fetchTurmasModalidade,
  gerarChamada,
} from '@/services/matricula-service';
import type { Aluno, Aula, Esporte, Evento, Horario, Turma } from '@/types/matricula';
import { formatarDataAula } from '@/utils/relatorio-data';

const AMARELO = '#F5C400';
const VERMELHO = '#DC2626';

const DIAS = [
  ['segunda', 'Segunda'],
  ['terca', 'Terça'],
  ['quarta', 'Quarta'],
  ['quinta', 'Quinta'],
  ['sexta', 'Sexta'],
  ['sabado', 'Sábado'],
  ['domingo', 'Domingo'],
] as const;

function rotuloDias(horarios: Horario[]) {
  const indices = DIAS.map((_, indice) => indice).filter((indice) =>
    horarios.some((item) => item[DIAS[indice][0]]),
  );

  if (indices.length === 0) {
    return '';
  }

  const contiguo = indices.every((valor, indice) => indice === 0 || valor === indices[indice - 1] + 1);
  const nomes = indices.map((indice) => DIAS[indice][1]);

  if (contiguo && nomes.length >= 3) {
    return `${nomes[0]} à ${nomes[nomes.length - 1]}`;
  }

  if (nomes.length === 1) {
    return nomes[0];
  }

  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}

function formatarHora(total: number) {
  const hora = Math.floor(total / 60);
  const minuto = total % 60;

  return minuto ? `${hora}h${String(minuto).padStart(2, '0')}` : `${hora}h`;
}

function rotuloHorario(horarios: Horario[]) {
  if (horarios.length === 0) {
    return '';
  }

  const minutos = horarios.map((item) => item.hora * 60 + item.minutos);
  const inicio = Math.min(...minutos);
  const fim = Math.max(...minutos);

  if (inicio === fim) {
    return formatarHora(inicio);
  }

  return `${formatarHora(inicio)} às ${formatarHora(fim)}`;
}

function valorObservacao(observacao: string, prefixo: string) {
  const linha = observacao
    .split('\n')
    .map((item) => item.trim())
    .find((item) => item.toLowerCase().startsWith(prefixo.toLowerCase()));

  return linha ? linha.slice(prefixo.length).trim() : '';
}

function nosUltimosDias(aula: Aula, dias: number) {
  const corte = new Date();
  corte.setHours(0, 0, 0, 0);
  corte.setDate(corte.getDate() - dias);
  return instanteAula(aula) >= corte.getTime();
}

function instanteAula(aula: Aula) {
  if (aula.horarioAula) {
    return aula.horarioAula;
  }

  const dia = aula.data.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (!dia) {
    return 0;
  }

  return new Date(Number(dia[1]), Number(dia[2]) - 1, Number(dia[3]), aula.hora, aula.minutos).getTime();
}

export default function TurmaModalidadeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ eventosId: string; esportesId: string; turmasId?: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const esportesId = Number(Array.isArray(params.esportesId) ? params.esportesId[0] : params.esportesId);
  const turmasIdInicial = Array.isArray(params.turmasId) ? params.turmasId[0] : params.turmasId || '';
  const { user, ready } = useAuth();
  const [gestor, setGestor] = useState(false);
  const [programacaoCompleta, setProgramacaoCompleta] = useState(false);
  const [evento, setEvento] = useState<Evento | null>(null);
  const [esporte, setEsporte] = useState<Esporte | null>(null);
  const [turmas, setTurmas] = useState<Turma[]>([]);
  const [horarios, setHorarios] = useState<Horario[]>([]);
  const [aulas, setAulas] = useState<Aula[]>([]);
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [turmaId, setTurmaId] = useState(turmasIdInicial);
  const [aba, setAba] = useState<'programacao' | 'alunos'>('programacao');
  const [carregando, setCarregando] = useState(true);
  const [detalhePronto, setDetalhePronto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [gerandoId, setGerandoId] = useState<number | null>(null);
  const [cancelando, setCancelando] = useState<Aula | null>(null);
  const [motivo, setMotivo] = useState('');
  const [confirmarCancelamento, setConfirmarCancelamento] = useState(true);
  const [salvandoCancelamento, setSalvandoCancelamento] = useState(false);
  const [desfazendo, setDesfazendo] = useState<Aula | null>(null);
  const [salvandoDesfazer, setSalvandoDesfazer] = useState(false);
  const [semPresenca, setSemPresenca] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!ready) {
      return;
    }

    if (!Number.isFinite(eventosId) || eventosId <= 0 || !Number.isFinite(esportesId) || esportesId <= 0) {
      setErro('Modalidade inválida.');
      setCarregando(false);
      return;
    }

    let ativo = true;
    setCarregando(true);
    setAulas([]);
    setAlunos([]);
    setHorarios([]);
    setDetalhePronto(false);

    Promise.all([
      fetchEvento(eventosId),
      fetchEsporte(esportesId).catch(() => null),
      fetchTurmasModalidade(eventosId, esportesId),
    ])
      .then(([eventoCarregado, esporteCarregado, turmasCarregadas]) => {
        if (!ativo) {
          return;
        }

        setEvento(eventoCarregado);
        setEsporte(esporteCarregado);
        setTurmas(turmasCarregadas);
      })
      .catch((caught) => {
        if (ativo) {
          setErro(getSafeMessage(caught));
        }
      })
      .finally(() => {
        if (ativo) {
          setCarregando(false);
        }
      });

    return () => {
      ativo = false;
    };
  }, [esportesId, eventosId, ready]);

  useEffect(() => {
    if (!ready || !user) {
      setGestor(false);
      setProgramacaoCompleta(false);
      return;
    }

    let ativo = true;
    setGestor(false);
    setProgramacaoCompleta(false);

    fetchEventoGestores(eventosId)
      .then((vinculos) => {
        if (ativo) {
          setGestor(gestorDaModalidade(vinculos, user.id, esportesId));
          setProgramacaoCompleta(gestorDoEvento(vinculos, user.id));
        }
      })
      .catch(() => {
        if (ativo) {
          setGestor(false);
          setProgramacaoCompleta(false);
        }
      });

    return () => {
      ativo = false;
    };
  }, [esportesId, eventosId, ready, user]);

  const turmaNumero = Number(turmaId);

  useEffect(() => {
    if (!ready || turmaNumero <= 0) {
      setDetalhePronto(false);
      return;
    }

    let ativo = true;
    setDetalhePronto(false);
    setErroAcao(null);
    setAulas([]);
    setAlunos([]);

    Promise.all([fetchAulasTurma(eventosId, turmaNumero), fetchAlunosTurma(eventosId, turmaNumero)])
      .then(([aulasCarregadas, alunosCarregados]) => {
        if (!ativo) {
          return;
        }

        setAulas(aulasCarregadas);
        setAlunos(alunosCarregados);
      })
      .catch((caught) => {
        if (ativo) {
          setErroAcao(getSafeMessage(caught));
        }
      })
      .finally(() => {
        if (ativo) {
          setDetalhePronto(true);
        }
      });

    return () => {
      ativo = false;
    };
  }, [turmaNumero, eventosId, ready]);

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      const ids = gestor
        ? aulas
            .filter((aula) => aula.listaPresenca && (programacaoCompleta || nosUltimosDias(aula, 30)))
            .map((aula) => aula.id)
        : [];

      if (ids.length === 0) {
        setSemPresenca(new Set());
        return;
      }

      Promise.all(
        ids.map(async (id) => {
          const chamada = await fetchChamada(id);
          return chamada.some((item) => item.alunoPresente) ? 0 : id;
        }),
      )
        .then((resultado) => {
          if (ativo) {
            setSemPresenca(new Set(resultado.filter((id) => id > 0)));
          }
        })
        .catch(() => {
          if (ativo) {
            setSemPresenca(new Set());
          }
        });

      return () => {
        ativo = false;
      };
    }, [aulas, gestor, programacaoCompleta]),
  );

  const horariosTurma = useMemo(
    () => horarios.filter((item) => item.turmas_id === turmaNumero),
    [horarios, turmaNumero],
  );
  const alunosTurma = useMemo(
    () =>
      alunos
        .filter((item) => item.turmas_id === turmaNumero)
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [alunos, turmaNumero],
  );
  const aulasTurma = useMemo(
    () =>
      aulas
        .filter((item) => item.turmas_id === turmaNumero)
        .filter((item) => programacaoCompleta || nosUltimosDias(item, 30))
        .sort((a, b) => instanteAula(b) - instanteAula(a)),
    [aulas, programacaoCompleta, turmaNumero],
  );
  const turmaSelecionada = turmas.find((item) => item.id === turmaNumero);
  const diasObservacao = valorObservacao(turmaSelecionada?.observacao ?? '', 'Dias:');
  const horarioObservacao = valorObservacao(turmaSelecionada?.observacao ?? '', 'Horário:');
  const dias = diasObservacao || rotuloDias(horariosTurma);
  const faixaHorario = horarioObservacao || rotuloHorario(horariosTurma);

  async function gerarLista(aula: Aula) {
    setErroAcao(null);
    setGerandoId(aula.id);

    try {
      const total = await gerarChamada(aula.id);
      setAulas((atual) =>
        atual.map((item) =>
          item.id === aula.id ? { ...item, listaPresenca: true, totalAlunos: total ?? alunosTurma.length } : item,
        ),
      );
    } catch (caught) {
      setErroAcao(getSafeMessage(caught));
    } finally {
      setGerandoId(null);
    }
  }

  async function refazerLista(aula: Aula) {
    setErroAcao(null);
    setGerandoId(aula.id);

    try {
      const chamada = await fetchChamada(aula.id);

      if (chamada.some((item) => item.alunoPresente)) {
        setSemPresenca((atual) => {
          const proxima = new Set(atual);
          proxima.delete(aula.id);
          return proxima;
        });
        setErroAcao('A lista não pode ser refeita porque já existe presença registrada.');
        setGerandoId(null);
        return;
      }

      await excluirListaPresenca(aula.id);
    } catch (caught) {
      setErroAcao(getSafeMessage(caught));
      setGerandoId(null);
      return;
    }

    try {
      const total = await gerarChamada(aula.id);
      setAulas((atual) =>
        atual.map((item) =>
          item.id === aula.id ? { ...item, listaPresenca: true, totalAlunos: total ?? alunosTurma.length } : item,
        ),
      );
    } catch (caught) {
      setAulas((atual) =>
        atual.map((item) => (item.id === aula.id ? { ...item, listaPresenca: false, totalAlunos: 0 } : item)),
      );
      setErroAcao(getSafeMessage(caught));
    } finally {
      setGerandoId(null);
    }
  }

  function abrirCancelamento(aula: Aula) {
    setMotivo('');
    setConfirmarCancelamento(true);
    setErroAcao(null);
    setCancelando(aula);
  }

  async function confirmar() {
    if (!cancelando || !confirmarCancelamento) {
      return;
    }

    setSalvandoCancelamento(true);
    setErroAcao(null);

    try {
      await cancelarAula(cancelando.id, motivo);
      const texto = motivo.trim();
      setAulas((atual) =>
        atual.map((item) =>
          item.id === cancelando.id ? { ...item, aulaCancelada: true, motivoCancelamento: texto } : item,
        ),
      );
      setCancelando(null);
    } catch (caught) {
      setErroAcao(getSafeMessage(caught));
    } finally {
      setSalvandoCancelamento(false);
    }
  }

  function abrirDesfazer(aula: Aula) {
    setErroAcao(null);
    setDesfazendo(aula);
  }

  async function confirmarDesfazer() {
    if (!desfazendo) {
      return;
    }

    setSalvandoDesfazer(true);
    setErroAcao(null);

    try {
      await desfazerCancelamentoAula(desfazendo.id);
      setAulas((atual) =>
        atual.map((item) =>
          item.id === desfazendo.id ? { ...item, aulaCancelada: false, motivoCancelamento: '' } : item,
        ),
      );
      setDesfazendo(null);
    } catch (caught) {
      setErroAcao(getSafeMessage(caught));
    } finally {
      setSalvandoDesfazer(false);
    }
  }

  function abrirLista(aula: Aula) {
    router.push({
      pathname: '/modalidades/lista/[aulasId]',
      params: {
        aulasId: String(aula.id),
        eventosId: String(eventosId),
        esportesId: String(esportesId),
      },
    });
  }

  return (
    <View style={styles.screen}>
      <BarraProfessor logoUrl={evento?.logoUrl} eventosId={eventosId} mostrarModalidades />
      <ScrollView contentContainerStyle={styles.page}>
        {carregando ? <ActivityIndicator color={colors.primary} /> : null}
        {erro ? <Text style={styles.erro}>{erro}</Text> : null}
        {!carregando && !erro ? (
          <View style={styles.miolo}>
            <Text style={styles.titulo}>{esporte?.esporte || turmas[0]?.esporte || 'Modalidade'}</Text>
            <View style={styles.seletor}>
              <Dropdown
                value={turmaId}
                placeholder="Escolha a turma"
                options={turmas.map((item) => ({ value: String(item.id), label: item.turma }))}
                onChange={(valor) => {
                  setTurmaId(valor);
                  setAba('programacao');
                }}
              />
            </View>
            {turmaNumero > 0 ? (
              <>
                {detalhePronto ? (
                  <View style={styles.total}>
                    <Text style={styles.totalTexto}>Total : {alunosTurma.length}</Text>
                  </View>
                ) : null}
                {dias ? <Text style={styles.meta}>Dias: {dias}</Text> : null}
                {faixaHorario ? <Text style={styles.meta}>Horário: {faixaHorario}</Text> : null}
                <View style={styles.abas}>
                  <Pressable
                    accessibilityRole="tab"
                    accessibilityState={{ selected: aba === 'alunos' }}
                    style={[styles.aba, aba === 'alunos' && styles.abaAtiva]}
                    onPress={() => setAba('alunos')}
                  >
                    <Text numberOfLines={1} style={[styles.abaTexto, aba === 'alunos' && styles.abaTextoAtivo]}>
                      Alunos
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="tab"
                    accessibilityState={{ selected: aba === 'programacao' }}
                    style={[styles.aba, aba === 'programacao' && styles.abaAtiva]}
                    onPress={() => setAba('programacao')}
                  >
                    <Text numberOfLines={1} style={[styles.abaTexto, aba === 'programacao' && styles.abaTextoAtivo]}>
                      Programação
                    </Text>
                  </Pressable>
                </View>
                {erroAcao ? <Text style={styles.erro}>{erroAcao}</Text> : null}
                {!detalhePronto ? (
                  <ActivityIndicator color={colors.primary} />
                ) : aba === 'alunos' ? (
                  alunosTurma.length === 0 ? (
                    <Text style={styles.vazio}>Nenhum aluno nesta turma.</Text>
                  ) : (
                    alunosTurma.map((item) => (
                      <View key={item.id} style={styles.aluno}>
                        <Text style={styles.alunoNome}>{item.nome}</Text>
                      </View>
                    ))
                  )
                ) : aulasTurma.length === 0 ? (
                  <Text style={styles.vazio}>Nenhuma aula encontrada.</Text>
                ) : (
                  aulasTurma.map((aula) => (
                    <View key={aula.id} style={[styles.aula, !gestor && styles.aulaPublica]}>
                      <Text style={[styles.aulaQuando, !gestor && styles.aulaQuandoPublica]}>{formatarDataAula(aula)}</Text>
                      {gestor ? (
                      <View style={styles.aulaAcoes}>
                        {aula.aulaCancelada ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Desfazer cancelamento ${formatarDataAula(aula)}`}
                            disabled={gerandoId === aula.id}
                            onPress={() => abrirDesfazer(aula)}
                          >
                            <Text style={styles.cancelada}>Cancelada</Text>
                          </Pressable>
                        ) : null}
                        {!aula.listaPresenca && !aula.aulaCancelada ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Gerar lista de presença aula ${aula.id}`}
                            disabled={gerandoId === aula.id}
                            onPress={() => gerarLista(aula)}
                          >
                            {gerandoId === aula.id ? (
                              <ActivityIndicator color={colors.primary} />
                            ) : (
                              <MaterialCommunityIcons name="check-bold" size={34} color={colors.primary} />
                            )}
                          </Pressable>
                        ) : null}
                        {aula.listaPresenca && !aula.aulaCancelada ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Cancelar aula ${formatarDataAula(aula)}`}
                            disabled={gerandoId === aula.id}
                            onPress={() => abrirCancelamento(aula)}
                          >
                            <Ionicons name="ban" size={26} color={VERMELHO} />
                          </Pressable>
                        ) : null}
                        {aula.listaPresenca && semPresenca.has(aula.id) ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Refazer lista de presença aula ${aula.id}`}
                            disabled={gerandoId === aula.id}
                            onPress={() => refazerLista(aula)}
                          >
                            {gerandoId === aula.id ? (
                              <ActivityIndicator color={colors.primary} />
                            ) : (
                              <Ionicons name="refresh" size={26} color={colors.primary} />
                            )}
                          </Pressable>
                        ) : null}
                        {aula.listaPresenca ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityState={{ disabled: aula.aulaCancelada }}
                            accessibilityLabel={`Lista de presença ${formatarDataAula(aula)}`}
                            disabled={aula.aulaCancelada}
                            onPress={() => abrirLista(aula)}
                          >
                            <FontAwesome5 name="bars" size={34} color={aula.aulaCancelada ? colors.disabled : colors.primary} />
                          </Pressable>
                        ) : null}
                      </View>
                      ) : null}
                    </View>
                  ))
                )}
              </>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      <Modal visible={cancelando !== null} transparent animationType="fade" onRequestClose={() => setCancelando(null)}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitulo}>Cancelamento de Aula</Text>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: confirmarCancelamento }}
              style={styles.checkLinha}
              onPress={() => setConfirmarCancelamento((atual) => !atual)}
            >
              <View style={[styles.check, confirmarCancelamento && styles.checkMarcado]}>
                {confirmarCancelamento ? <Ionicons name="checkmark" size={16} color="#15803D" /> : null}
              </View>
              <Text style={styles.checkTexto}>Cancelar Aula</Text>
            </Pressable>
            <Text style={styles.modalTurma}>{turmas.find((item) => item.id === cancelando?.turmas_id)?.turma}</Text>
            <Text style={styles.modalQuando}>{cancelando ? formatarDataAula(cancelando) : ''}</Text>
            <Text style={styles.motivoRotulo}>Motivo:</Text>
            <TextInput
              value={motivo}
              onChangeText={setMotivo}
              placeholder="Digite o motivo"
              placeholderTextColor={colors.placeholder}
              style={styles.motivo}
            />
            {erroAcao && cancelando ? <Text style={styles.erro}>{erroAcao}</Text> : null}
            <View style={styles.modalAcoes}>
              <Pressable
                accessibilityRole="button"
                style={styles.voltar}
                onPress={() => setCancelando(null)}
                disabled={salvandoCancelamento}
              >
                <Ionicons name="arrow-undo" size={16} color={colors.surface} />
                <Text style={styles.acaoTexto}>Voltar</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={!confirmarCancelamento || salvandoCancelamento}
                style={[styles.confirmar, (!confirmarCancelamento || salvandoCancelamento) && styles.desabilitado]}
                onPress={confirmar}
              >
                {salvandoCancelamento ? (
                  <ActivityIndicator color={colors.surface} />
                ) : (
                  <>
                    <Ionicons name="checkmark" size={16} color={colors.surface} />
                    <Text style={styles.acaoTexto}>Confirmar</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <Modal visible={desfazendo !== null} transparent animationType="fade" onRequestClose={() => setDesfazendo(null)}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitulo}>Desfazer cancelamento</Text>
            <Text style={styles.modalTurma}>{turmas.find((item) => item.id === desfazendo?.turmas_id)?.turma}</Text>
            <Text style={styles.modalQuando}>{desfazendo ? formatarDataAula(desfazendo) : ''}</Text>
            {desfazendo?.motivoCancelamento ? (
              <Text style={styles.modalQuando}>Motivo: {desfazendo.motivoCancelamento}</Text>
            ) : null}
            <Text style={styles.modalQuando}>A falta justificada dos alunos também será desfeita.</Text>
            {erroAcao && desfazendo ? <Text style={styles.erro}>{erroAcao}</Text> : null}
            <View style={styles.modalAcoes}>
              <Pressable
                accessibilityRole="button"
                style={styles.voltar}
                onPress={() => setDesfazendo(null)}
                disabled={salvandoDesfazer}
              >
                <Ionicons name="arrow-undo" size={16} color={colors.surface} />
                <Text style={styles.acaoTexto}>Voltar</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={salvandoDesfazer}
                style={[styles.confirmar, salvandoDesfazer && styles.desabilitado]}
                onPress={confirmarDesfazer}
              >
                {salvandoDesfazer ? (
                  <ActivityIndicator color={colors.surface} />
                ) : (
                  <>
                    <Ionicons name="checkmark" size={16} color={colors.surface} />
                    <Text style={styles.acaoTexto}>Confirmar</Text>
                  </>
                )}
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
  page: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 28,
  },
  miolo: {
    width: '100%',
    maxWidth: 520,
    alignItems: 'center',
    gap: 12,
  },
  titulo: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
  },
  seletor: {
    width: '100%',
    maxWidth: 420,
  },
  total: {
    backgroundColor: AMARELO,
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  totalTexto: {
    color: '#111111',
    fontSize: 16,
    fontWeight: '800',
  },
  meta: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 16,
    textAlign: 'center',
  },
  abas: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    alignSelf: 'center',
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
  },
  aba: {
    flexGrow: 0,
    flexShrink: 0,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomWidth: 0,
    borderTopLeftRadius: radius.sm,
    borderTopRightRadius: radius.sm,
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginBottom: -2,
  },
  abaAtiva: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  abaTexto: {
    color: colors.textMuted,
    fontSize: 16,
    fontWeight: '700',
  },
  abaTextoAtivo: {
    color: colors.surface,
  },
  aluno: {
    width: '100%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: '#D5DDE6',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  alunoNome: {
    fontFamily: fonts.sans,
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  aula: {
    width: '100%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: '#D5DDE6',
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  aulaPublica: {
    width: 220,
    justifyContent: 'center',
  },
  aulaQuando: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  aulaQuandoPublica: {
    width: '100%',
    textAlign: 'center',
  },
  aulaAcoes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cancelada: {
    color: VERMELHO,
    fontSize: 14,
    fontWeight: '700',
  },
  vazio: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 16,
    textAlign: 'center',
  },
  erro: {
    color: colors.dangerText,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  overlay: {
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
    borderRadius: radius.md,
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 10,
  },
  modalTitulo: {
    color: VERMELHO,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  checkLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  check: {
    width: 22,
    height: 22,
    borderWidth: 1,
    borderColor: '#94A3B8',
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  checkMarcado: {
    borderColor: '#15803D',
  },
  checkTexto: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  modalTurma: {
    fontFamily: fonts.sans,
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  modalQuando: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 16,
    textAlign: 'center',
  },
  motivoRotulo: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  motivo: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 16,
    color: colors.text,
  },
  modalAcoes: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginTop: 6,
  },
  voltar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#111111',
    borderRadius: radius.sm,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  confirmar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  acaoTexto: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  desabilitado: {
    opacity: 0.55,
  },
});
