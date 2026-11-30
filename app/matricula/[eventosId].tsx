import Feather from '@expo/vector-icons/Feather';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { createElement, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { Dropdown } from '@/components/dropdown';
import { ActionButton, Field } from '@/components/form';
import { colors, radius } from '@/constants/theme';
import { getSafeMessage } from '@/services/api';
import {
  atualizarInscricaoModalidade,
  atualizarTitular,
  buscarTitularPorMatricula,
  criarInscricaoModalidade,
  criarInscrito,
  criarTitular,
  fetchEsportes,
  fetchEvento,
  fetchInscritosPorMatricula,
  fetchModalidadesDoInscrito,
  fetchTurmas,
} from '@/services/matricula-service';
import type { Esporte, Evento, InscricaoModalidade, Inscrito, Titular, Turma } from '@/types/matricula';
import { marcarAvisoRetorno } from '@/utils/aviso-retorno';
import { dataNascimentoValida, maskDataNascimento } from '@/utils/data-nascimento';
import { formatNome, nomeCompletoValido } from '@/utils/nome';
import { maskTelefone, telefoneLimpoValido } from '@/utils/phone';

function statusDaInscricao(item: InscricaoModalidade): { texto: string; tipo: 'espera' | 'aprovacao' } | null {
  if (item.excluir) {
    return null;
  }

  if (item.listaEspera) {
    return { texto: 'Está na Lista de Espera', tipo: 'espera' };
  }

  if (!item.gerado) {
    return { texto: 'Aguardando aprovação', tipo: 'aprovacao' };
  }

  return null;
}

export default function MatriculaScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);

  const [evento, setEvento] = useState<Evento | null>(null);
  const [esportes, setEsportes] = useState<Esporte[]>([]);
  const [turmas, setTurmas] = useState<Turma[]>([]);
  const [loadingBase, setLoadingBase] = useState(true);
  const [baseError, setBaseError] = useState<string | null>(null);

  const [matricula, setMatricula] = useState('');
  const [checking, setChecking] = useState(false);
  const [searched, setSearched] = useState(false);
  const [titularEncontrado, setTitularEncontrado] = useState<Titular | null>(null);
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [editandoTitular, setEditandoTitular] = useState(false);
  const [savingTitular, setSavingTitular] = useState(false);
  const [titularAtivo, setTitularAtivo] = useState<Titular | null>(null);

  const [inscritos, setInscritos] = useState<Inscrito[]>([]);
  const [inscritoExpandidoId, setInscritoExpandidoId] = useState<number | null>(null);
  const [modalidadesPorInscrito, setModalidadesPorInscrito] = useState<Record<number, InscricaoModalidade[]>>({});
  const [carregandoExpansao, setCarregandoExpansao] = useState<number | null>(null);
  const [adicionandoInscritoId, setAdicionandoInscritoId] = useState<number | null>(null);
  const [addEsporteId, setAddEsporteId] = useState<number | null>(null);
  const [addTurmaId, setAddTurmaId] = useState<number | null>(null);
  const [editandoModalidadeId, setEditandoModalidadeId] = useState<number | null>(null);
  const [editEsporteId, setEditEsporteId] = useState<number | null>(null);
  const [editTurmaId, setEditTurmaId] = useState<number | null>(null);
  const [savingAlteracao, setSavingAlteracao] = useState(false);
  const [loadingInscritos, setLoadingInscritos] = useState(false);
  const [matriculado, setMatriculado] = useState('');
  const [nascimento, setNascimento] = useState('');
  const [problemaSaude, setProblemaSaude] = useState(false);
  const [problemaSaudeDesc, setProblemaSaudeDesc] = useState('');
  const [savingInscrito, setSavingInscrito] = useState(false);
  const [savingModalidade, setSavingModalidade] = useState(false);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!Number.isFinite(eventosId) || eventosId <= 0) {
      setBaseError('Evento inválido.');
      setLoadingBase(false);
      return;
    }

    let active = true;

    Promise.all([fetchEvento(eventosId), fetchEsportes(eventosId), fetchTurmas(eventosId)])
      .then(([eventoCarregado, esportesCarregados, turmasCarregadas]) => {
        if (!active) {
          return;
        }

        setEvento(eventoCarregado);
        setEsportes(esportesCarregados.filter((item) => item.inscricaoLiberada));
        setTurmas(turmasCarregadas.filter((item) => item.inscricaoLiberada));

        if (!eventoCarregado) {
          setBaseError('Evento não encontrado.');
        }
      })
      .catch((caught) => {
        if (active) {
          setBaseError(getSafeMessage(caught));
        }
      })
      .finally(() => {
        if (active) {
          setLoadingBase(false);
        }
      });

    return () => {
      active = false;
    };
  }, [eventosId]);

  useEffect(() => {
    if (!titularEncontrado) {
      setInscritos([]);
      setModalidadesPorInscrito({});
      return;
    }

    let active = true;
    setLoadingInscritos(true);

    fetchInscritosPorMatricula({
      eventosId,
      matricula: titularEncontrado.matricula,
    })
      .then((lista) => {
        if (active) {
          setInscritos(lista);
        }
      })
      .catch((caught) => {
        if (active) {
          setError(getSafeMessage(caught));
        }
      })
      .finally(() => {
        if (active) {
          setLoadingInscritos(false);
        }
      });

    return () => {
      active = false;
    };
  }, [eventosId, titularEncontrado]);

  const inscritoInclusao = inscritos.find((item) => item.id === adicionandoInscritoId) ?? null;
  const turmasParaIncluir = turmas.filter((turma) => turma.esportes_id === addEsporteId);
  const turmaParaIncluir = turmasParaIncluir.find((turma) => turma.id === addTurmaId) ?? null;
  const inscricoesDaInclusao = (inscritoInclusao ? modalidadesPorInscrito[inscritoInclusao.id] : []) ?? [];

  function resetDepoisDaCota() {
    setTitularAtivo(null);
    setMessage(null);
    setError(null);
    setEditandoTitular(false);
    setInscritoExpandidoId(null);
    setAdicionandoInscritoId(null);
    setAddEsporteId(null);
    setAddTurmaId(null);
    setEditandoModalidadeId(null);
    setModalidadesPorInscrito({});
  }

  async function checarCota() {
    const numero = matricula.trim();

    if (!numero) {
      setError('Informe o número da cota.');
      return;
    }

    setChecking(true);
    setError(null);
    setMessage(null);
    resetDepoisDaCota();

    try {
      const titular = await buscarTitularPorMatricula({
        eventosId,
        matricula: numero,
        socioAtleta: false,
      });
      setSearched(true);
      setTitularEncontrado(titular);
      setNome(titular?.titular ?? '');
      setTelefone(maskTelefone(titular?.telefone ?? ''));
      setEditandoTitular(false);
    } catch (caught) {
      setSearched(false);
      setError(getSafeMessage(caught));
    } finally {
      setChecking(false);
    }
  }

  async function salvarTitular() {
    if (!nomeCompletoValido(nome)) {
      setError('Informe o nome completo do titular.');
      return;
    }

    if (!telefoneLimpoValido(telefone)) {
      setError('Informe o telefone com DDD. O DDD 55 é aceito; o código do país 55 não entra no campo novo.');
      return;
    }

    setSavingTitular(true);
    setError(null);
    setMessage(null);

    try {
      if (titularEncontrado) {
        await atualizarTitular({
          titular: titularEncontrado,
          nome,
          telefone,
        });
        const atualizado: Titular = {
          ...titularEncontrado,
          titular: formatNome(nome),
          telefone: maskTelefone(telefone),
        };
        setTitularEncontrado(atualizado);
        setEditandoTitular(false);
        setMessage('Titular atualizado.');
      } else {
        const criado = await criarTitular({
          eventosId,
          matricula: matricula.trim(),
          titular: nome,
          telefone,
        });
        setTitularEncontrado(criado);
        setTitularAtivo(criado);
        setNome(criado.titular);
        setTelefone(maskTelefone(criado.telefone || telefone));
        setMessage('Titular cadastrado.');
      }
    } catch (caught) {
      setError(getSafeMessage(caught));
    } finally {
      setSavingTitular(false);
    }
  }

  function abrirNovaInscricao() {
    if (!titularEncontrado) {
      return;
    }

    setTitularAtivo(titularEncontrado);
    setMatriculado('');
    setNascimento('');
    setProblemaSaude(false);
    setProblemaSaudeDesc('');
    setError(null);
  }

  function fecharNovaInscricao() {
    setTitularAtivo(null);
    setError(null);
  }

  async function salvarInscrito() {
    const titular = titularAtivo ?? titularEncontrado;

    if (!titular) {
      return;
    }

    if (!nomeCompletoValido(matriculado)) {
      setError('Informe o nome completo do inscrito.');
      return;
    }

    if (!dataNascimentoValida(nascimento)) {
      setError('Informe a data de nascimento no formato dd/mm/yy.');
      return;
    }

    if (problemaSaude && !problemaSaudeDesc.trim()) {
      setError('Descreva o problema de saúde.');
      return;
    }

    setSavingInscrito(true);
    setError(null);
    setMessage(null);

    try {
      const criado = await criarInscrito({
        eventosId,
        titular,
        matriculado,
        dataNascimento: nascimento,
        problemaSaude,
        problemaSaudeDesc,
      });
      setInscritos((current) =>
        [...current, criado].sort((a, b) => a.matriculado.localeCompare(b.matriculado, 'pt-BR')),
      );
      setModalidadesPorInscrito((current) => ({ ...current, [criado.id]: [] }));
      setMatriculado('');
      setNascimento('');
      setProblemaSaude(false);
      setProblemaSaudeDesc('');
      setTitularAtivo(null);
      setInscritoExpandidoId(null);
      setAdicionandoInscritoId(criado.id);
      setAddEsporteId(null);
      setAddTurmaId(null);
      setMessage(null);
    } catch (caught) {
      setError(getSafeMessage(caught));
    } finally {
      setSavingInscrito(false);
    }
  }

  async function carregarModalidades(inscrito: Inscrito) {
    if (modalidadesPorInscrito[inscrito.id]) {
      return;
    }

    setCarregandoExpansao(inscrito.id);

    try {
      const lista = await fetchModalidadesDoInscrito({
        eventosId,
        inscritosId: inscrito.id,
      });
      setModalidadesPorInscrito((current) => ({ ...current, [inscrito.id]: lista }));
    } catch (caught) {
      setError(getSafeMessage(caught));
    } finally {
      setCarregandoExpansao(null);
    }
  }

  async function alternarInscritoNoModal(inscrito: Inscrito) {
    if (inscritoExpandidoId === inscrito.id) {
      setInscritoExpandidoId(null);
      setEditandoModalidadeId(null);
      return;
    }

    setAdicionandoInscritoId(null);
    setAddEsporteId(null);
    setAddTurmaId(null);
    setInscritoExpandidoId(inscrito.id);
    void carregarModalidades(inscrito);
  }

  function fecharInclusao() {
    setAdicionandoInscritoId(null);
    setAddEsporteId(null);
    setAddTurmaId(null);
  }

  function abrirInclusao(inscrito: Inscrito) {
    setError(null);

    if (adicionandoInscritoId === inscrito.id) {
      fecharInclusao();
      return;
    }

    setInscritoExpandidoId(null);
    setAdicionandoInscritoId(inscrito.id);
    setAddEsporteId(null);
    setAddTurmaId(null);
    void carregarModalidades(inscrito);
  }

  function conflitoInscricao(
    lista: InscricaoModalidade[],
    esporte: Esporte,
    turma: Turma,
    ignorarId?: number,
  ) {
    const outras = lista.filter((item) => !item.excluir && item.id !== ignorarId);

    if (outras.some((item) => item.turmas_id === turma.id)) {
      return 'Este inscrito já está nessa turma.';
    }

    if (esporte.inscricaoUnica && outras.some((item) => item.esportes_id === esporte.id)) {
      return 'Esta modalidade aceita uma inscrição por pessoa.';
    }

    return null;
  }

  function guardarModalidade(inscritosId: number, item: InscricaoModalidade, modo: 'incluir' | 'substituir') {
    setModalidadesPorInscrito((current) => {
      const lista = current[inscritosId] ?? [];
      const next =
        modo === 'incluir'
          ? [...lista.filter((row) => row.id !== item.id), item]
          : lista.map((row) => (row.id === item.id ? item : row));
      return { ...current, [inscritosId]: next };
    });

  }

  async function adicionarModalidadeNoModal(inscrito: Inscrito) {
    const esporte = esportes.find((item) => item.id === addEsporteId) ?? null;
    const turma = turmas.find((item) => item.id === addTurmaId && item.esportes_id === addEsporteId) ?? null;

    if (!esporte || !turma) {
      setError('Selecione a modalidade e a turma.');
      return;
    }

    setSavingModalidade(true);
    setError(null);
    setMessage(null);

    try {
      const existentes =
        modalidadesPorInscrito[inscrito.id] ??
        (await fetchModalidadesDoInscrito({ eventosId, inscritosId: inscrito.id }));
      const conflito = conflitoInscricao(existentes, esporte, turma);

      if (conflito) {
        setModalidadesPorInscrito((current) => ({ ...current, [inscrito.id]: existentes }));
        setError(conflito);
        return;
      }

      const criada = await criarInscricaoModalidade({
        eventosId,
        inscrito,
        esporte,
        turma,
      });
      setModalidadesPorInscrito((current) => ({
        ...current,
        [inscrito.id]: [...(current[inscrito.id] ?? existentes), criada],
      }));

      setAddTurmaId(null);
      setMessage(
        criada.listaEspera
          ? 'Inscrição registrada na lista de espera. O aluno dessa fila é gerado à parte.'
          : 'Inscrição registrada. O gestor gera o aluno pela lista da modalidade.',
      );
    } catch (caught) {
      setError(getSafeMessage(caught));
    } finally {
      setSavingModalidade(false);
    }
  }

  function iniciarAlteracao(item: InscricaoModalidade) {
    if (item.gerado) {
      return;
    }

    setEditandoModalidadeId(item.id);
    setEditEsporteId(item.esportes_id);
    setEditTurmaId(item.turmas_id);
    setError(null);
  }

  async function salvarAlteracao(inscrito: Inscrito, item: InscricaoModalidade) {
    if (item.gerado) {
      return;
    }

    const esporte = esportes.find((opcao) => opcao.id === editEsporteId) ?? null;
    const turma =
      turmas.find((opcao) => opcao.id === editTurmaId && opcao.esportes_id === editEsporteId) ?? null;

    if (!esporte || !turma) {
      setError('Selecione a modalidade e a turma.');
      return;
    }

    if (esporte.id === item.esportes_id && turma.id === item.turmas_id) {
      setEditandoModalidadeId(null);
      return;
    }

    const lista = modalidadesPorInscrito[inscrito.id] ?? [];
    const conflito = conflitoInscricao(lista, esporte, turma, item.id);

    if (conflito) {
      setError(conflito);
      return;
    }

    setSavingAlteracao(true);
    setError(null);
    setMessage(null);

    try {
      const atualizada = await atualizarInscricaoModalidade({
        inscricao: item,
        esporte,
        turma,
      });
      guardarModalidade(inscrito.id, atualizada, 'substituir');
      setEditandoModalidadeId(null);
      setMessage('Modalidade alterada.');
    } catch (caught) {
      setError(getSafeMessage(caught));
    } finally {
      setSavingAlteracao(false);
    }
  }

  function voltarEvento() {
    marcarAvisoRetorno(eventosId);
    router.push({
      pathname: '/evento/[eventosId]',
      params: { eventosId: String(eventosId), aviso: '1' },
    });
  }

  function encerrar() {
    setMatricula('');
    setSearched(false);
    setTitularEncontrado(null);
    setNome('');
    setTelefone('');
    setEditandoTitular(false);
    setTitularAtivo(null);
    setMatriculado('');
    setNascimento('');
    setProblemaSaude(false);
    setProblemaSaudeDesc('');
    setInscritoExpandidoId(null);
    setAdicionandoInscritoId(null);
    setAddEsporteId(null);
    setAddTurmaId(null);
    setEditandoModalidadeId(null);
    setModalidadesPorInscrito({});
    setMessage(null);
    setError(null);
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
      <View style={styles.headerActions}>
        <CabecalhoUsuario empurrar={false} onVoltar={voltarEvento} />
      </View>
    </View>
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.content}>
        {loadingBase ? <ActivityIndicator color={colors.primary} /> : null}
        {baseError ? <Text style={styles.error}>{baseError}</Text> : null}

        {evento ? (
          <View style={styles.card}>
            <Text style={styles.section}>Dados do titular</Text>
            <Field
              label="Número da cota"
              value={matricula}
              onChangeText={setMatricula}
              autoCapitalize="none"
              keyboardType="number-pad"
            />
            {!titularEncontrado ? (
              <View style={styles.acoesCota}>
                <ActionButton
                  label={checking ? 'Consultando...' : 'Consultar'}
                  onPress={() => void checarCota()}
                  disabled={checking}
                  style={styles.acaoCota}
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={voltarEvento}
                  style={({ hovered, pressed }) => [styles.fecharCota, (hovered || pressed) && styles.fecharCotaHover]}
                >
                  <Text style={styles.fecharTexto}>Fechar</Text>
                </Pressable>
              </View>
            ) : null}

            {searched && !titularEncontrado ? (
              <Text style={styles.status}>Cota nova. Informe o nome e o telefone do titular.</Text>
            ) : null}

            {searched ? (
              <>
                <Field
                  label="Nome completo"
                  value={nome}
                  onChangeText={setNome}
                  editable={!titularEncontrado || editandoTitular}
                />
                <Field
                  label="Telefone"
                  value={telefone}
                  onChangeText={(value) => setTelefone(maskTelefone(value))}
                  placeholder="(99)99999-9999"
                  autoCapitalize="none"
                  keyboardType="phone-pad"
                  editable={!titularEncontrado || editandoTitular}
                />
              </>
            ) : null}

            <View style={styles.row}>
              {titularEncontrado ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Alterar titular"
                  onPress={() => setEditandoTitular(true)}
                  style={[styles.editButton, editandoTitular && styles.editButtonOn]}
                >
                  <Text style={styles.editIcon}>✎</Text>
                </Pressable>
              ) : null}
              {!titularEncontrado || editandoTitular ? (
                searched ? (
                  <ActionButton
                    label={savingTitular ? 'Salvando...' : titularEncontrado ? 'Salvar titular' : 'Cadastrar titular'}
                    onPress={() => void salvarTitular()}
                    disabled={savingTitular || !searched}
                  />
                ) : null
              ) : null}
              {titularEncontrado ? <ActionButton label="Encerrar" onPress={encerrar} tone="black" /> : null}
            </View>
          </View>
        ) : null}

        {titularEncontrado ? (
          <View style={styles.card}>
            {loadingInscritos ? <ActivityIndicator color={colors.primary} /> : null}
            {inscritos.map((inscrito) => {
              const aberto = inscritoExpandidoId === inscrito.id;
              const adicionando = adicionandoInscritoId === inscrito.id;
              const turmasDoInscrito = modalidadesPorInscrito[inscrito.id] ?? [];

              return (
                <View key={inscrito.id}>
                  <View style={styles.modalNome}>
                    <Text style={styles.modalNomeTexto}>{inscrito.matriculado}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Ver modalidades"
                      onPress={() => void alternarInscritoNoModal(inscrito)}
                      style={[styles.iconButton, styles.eyeButton, aberto && styles.iconButtonOn]}
                    >
                      <EyeIcon />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={adicionando ? 'Cancelar inclusão' : 'Adicionar modalidade'}
                      onPress={() => abrirInclusao(inscrito)}
                      style={[styles.iconButton, styles.plusButton, adicionando && styles.iconButtonOn]}
                    >
                      {adicionando ? <Feather name="trash-2" size={28} color={colors.danger} /> : <PlusIcon />}
                    </Pressable>
                  </View>
                  {aberto ? (
                    <View style={styles.modalTurmas}>
                      {carregandoExpansao === inscrito.id ? <ActivityIndicator color={colors.primary} /> : null}
                      {carregandoExpansao !== inscrito.id && turmasDoInscrito.length === 0 ? (
                        <Text style={styles.choiceMeta}>Nenhuma modalidade inscrita.</Text>
                      ) : null}
                      {turmasDoInscrito.map((item) => {
                        const editando = editandoModalidadeId === item.id;
                        const esportesEdicao = esportes.some((esporte) => esporte.id === item.esportes_id)
                          ? esportes
                          : [
                              {
                                id: item.esportes_id,
                                esporte: item.esporte,
                                eventos_id: item.eventos_id,
                                inscricaoLiberada: true,
                                inscricaoUnica: false,
                                aceitaJustificativa: false,
                                created_at: null,
                              },
                              ...esportes,
                            ];
                        const turmasDaEdicao = turmas.filter((turma) => turma.esportes_id === editEsporteId);
                        const turmaAtual =
                          editEsporteId === item.esportes_id &&
                          !turmasDaEdicao.some((turma) => turma.id === item.turmas_id)
                            ? {
                                id: item.turmas_id,
                                turma: item.turma,
                                esportes_id: item.esportes_id,
                                eventos_id: item.eventos_id,
                                inscricaoLiberada: true,
                                listaEspera: item.listaEspera,
                                observacao: '',
                                esporte: item.esporte,
                                created_at: null,
                              }
                            : null;
                        const turmasEdicao = turmaAtual ? [turmaAtual, ...turmasDaEdicao] : turmasDaEdicao;

                        return (
                          <View key={item.id} style={styles.modalTurmaBloco}>
                            <Text style={styles.modalTurma}>
                              <Text style={styles.modalidadeNome}>{item.esporte}</Text>
                              {'\n'}
                              {item.turma}
                            </Text>
                            {!item.gerado ? (
                              <View style={styles.statusAcao}>
                                <Text style={item.listaEspera ? styles.listaEspera : styles.aguardando}>
                                  {item.listaEspera ? 'Lista de espera' : 'Aguardando aprovação'}
                                </Text>
                                {editando ? null : (
                                  <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="Alterar modalidade"
                                    onPress={() => iniciarAlteracao(item)}
                                    style={styles.editButton}
                                  >
                                    <Text style={styles.editIcon}>✎</Text>
                                  </Pressable>
                                )}
                              </View>
                            ) : item.listaEspera ? (
                              <Text style={styles.listaEspera}>Lista de espera</Text>
                            ) : (
                              <Text style={styles.choiceMeta}>Aluno já gerado</Text>
                            )}
                            {editando ? (
                              <View style={styles.modalForm}>
                                <Dropdown
                                  label="Modalidade"
                                  placeholder="Selecione a modalidade"
                                  value={editEsporteId ? String(editEsporteId) : ''}
                                  options={esportesEdicao.map((esporte) => ({
                                    value: String(esporte.id),
                                    label: esporte.esporte,
                                  }))}
                                  onChange={(next) => {
                                    setEditEsporteId(next ? Number(next) : null);
                                    setEditTurmaId(null);
                                  }}
                                />
                                <Dropdown
                                  label="Turma"
                                  placeholder="Selecione a turma"
                                  value={editTurmaId ? String(editTurmaId) : ''}
                                  disabled={!editEsporteId}
                                  options={turmasEdicao.map((turma) => ({
                                    value: String(turma.id),
                                    label: turma.turma,
                                  }))}
                                  onChange={(next) => setEditTurmaId(next ? Number(next) : null)}
                                />
                                <ActionButton
                                  label={savingAlteracao ? 'Salvando...' : 'Salvar alteração'}
                                  onPress={() => void salvarAlteracao(inscrito, item)}
                                  disabled={savingAlteracao}
                                />
                              </View>
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              );
            })}
            {!loadingInscritos ? <ActionButton label="Adicionar Inscrição" onPress={abrirNovaInscricao} /> : null}
          </View>
        ) : null}

        {message ? <Text style={styles.success}>{message}</Text> : null}
        {error && !titularAtivo ? <Text style={styles.error}>{error}</Text> : null}
      </View>
    </ScrollView>

    <Modal visible={titularAtivo != null} transparent animationType="fade" onRequestClose={fecharNovaInscricao}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={styles.section}>Adicionar inscrito</Text>
          <Field label="Nome completo do inscrito" value={matriculado} onChangeText={setMatriculado} />
          <Field
            label="Data de nascimento"
            value={nascimento}
            onChangeText={(value) => setNascimento(maskDataNascimento(value))}
            placeholder="dd/mm/yy"
            autoCapitalize="none"
            keyboardType="number-pad"
          />
          <Pressable style={styles.checkRow} onPress={() => setProblemaSaude((value) => !value)}>
            <View style={[styles.checkbox, problemaSaude && styles.checkboxOn]} />
            <Text style={styles.checkLabel}>Algum problema de saúde?</Text>
          </Pressable>
          {problemaSaude ? (
            <Field
              label="Descrição"
              value={problemaSaudeDesc}
              onChangeText={setProblemaSaudeDesc}
              autoCapitalize="sentences"
            />
          ) : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <ActionButton
            label={savingInscrito ? 'Salvando...' : 'Salvar inscrito'}
            onPress={() => void salvarInscrito()}
            disabled={savingInscrito}
          />
          <Pressable accessibilityRole="button" onPress={fecharNovaInscricao} style={styles.fechar}>
            <Text style={styles.fecharTexto}>Fechar</Text>
          </Pressable>
        </View>
      </View>
    </Modal>

    <Modal visible={inscritoInclusao != null} transparent animationType="fade" onRequestClose={fecharInclusao}>
      <View style={styles.modalBackdrop}>
        <View style={styles.inclusaoCard}>
          <Text style={styles.inclusaoTitulo}>Adicionar Modalidade</Text>
          <Text style={styles.inclusaoNome}>{inscritoInclusao?.matriculado}</Text>
          <ScrollView style={styles.modalList} contentContainerStyle={styles.inclusaoLista}>
            {inscritoInclusao && carregandoExpansao === inscritoInclusao.id ? (
              <ActivityIndicator color={colors.primary} />
            ) : null}
            {inscritoInclusao && carregandoExpansao !== inscritoInclusao.id && inscricoesDaInclusao.filter((item) => !item.excluir).length === 0 ? (
              <Text style={styles.choiceMeta}>Nenhuma modalidade inscrita.</Text>
            ) : null}
            {inscricoesDaInclusao
              .filter((item) => !item.excluir)
              .map((item) => {
                const status = statusDaInscricao(item);

                return (
                  <View key={item.id} style={styles.inclusaoItem}>
                    <Text style={styles.modalidadeNome}>{item.esporte}</Text>
                    <Text style={styles.modalTurma}>{item.turma}</Text>
                    {status ? (
                      <Text style={status.tipo === 'espera' ? styles.listaEspera : styles.aguardando}>{status.texto}</Text>
                    ) : null}
                  </View>
                );
              })}
            <Dropdown
              placeholder="Selecione a modalidade"
              value={addEsporteId ? String(addEsporteId) : ''}
              options={esportes.map((esporte) => ({
                value: String(esporte.id),
                label: esporte.esporte,
              }))}
              onChange={(next) => {
                setAddEsporteId(next ? Number(next) : null);
                setAddTurmaId(null);
              }}
            />
            <Dropdown
              placeholder="Selecione a turma"
              value={addTurmaId ? String(addTurmaId) : ''}
              disabled={!addEsporteId}
              options={turmasParaIncluir.map((turma) => ({
                value: String(turma.id),
                label: turma.turma,
              }))}
              onChange={(next) => setAddTurmaId(next ? Number(next) : null)}
            />
            {addEsporteId && turmasParaIncluir.length === 0 ? (
              <Text style={styles.help}>Nenhuma turma liberada nesta modalidade.</Text>
            ) : null}
            {turmaParaIncluir ? (
              <ActionButton
                label={
                  savingModalidade
                    ? 'Enviando...'
                    : turmaParaIncluir.listaEspera
                      ? 'Entrar na lista de espera'
                      : 'Adicionar Modalidade'
                }
                onPress={() => {
                  if (inscritoInclusao) {
                    void adicionarModalidadeNoModal(inscritoInclusao);
                  }
                }}
                disabled={savingModalidade}
              />
            ) : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Pressable accessibilityRole="button" onPress={fecharInclusao} style={styles.fechar}>
              <Text style={styles.fecharTexto}>Fechar</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
    </View>
  );
}

function EyeIcon() {
  return createElement(
    'svg',
    {
      width: 52,
      height: 32,
      viewBox: '0 0 24 16',
      fill: 'none',
      'aria-hidden': true,
      style: { display: 'block', pointerEvents: 'none' },
    },
    createElement('path', {
      d: 'M1 8Q12 0.4 23 8Q12 15.6 1 8Z',
      stroke: colors.primary,
      strokeWidth: 1.6,
      strokeLinejoin: 'round',
    }),
    createElement('circle', {
      cx: 12,
      cy: 8,
      r: 3.2,
      fill: colors.primary,
    }),
  );
}

function PlusIcon() {
  return createElement(
    'svg',
    {
      width: 32,
      height: 32,
      viewBox: '0 0 24 24',
      fill: 'none',
      'aria-hidden': true,
      style: { display: 'block', pointerEvents: 'none' },
    },
    createElement('path', {
      d: 'M12 2.5v19M2.5 12h19',
      stroke: colors.primary,
      strokeWidth: 2.4,
      strokeLinecap: 'round',
    }),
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
    paddingBottom: 48,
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
    justifyContent: 'space-between',
    gap: 12,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
  },
  logo: {
    width: 44,
    height: 44,
  },
  content: {
    width: '100%',
    maxWidth: 720,
    padding: 16,
    gap: 14,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  section: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  editButton: {
    width: 48,
    height: 48,
    minWidth: 48,
    minHeight: 48,
    flexShrink: 0,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  editButtonOn: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  editIcon: {
    fontSize: 26,
    color: colors.primary,
    lineHeight: 28,
  },
  help: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  acoesCota: {
    flexDirection: 'row',
    gap: 10,
  },
  acaoCota: {
    flex: 1,
  },
  fecharCota: {
    flex: 1,
    backgroundColor: '#111827',
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  fecharCotaHover: {
    opacity: 0.85,
  },
  status: {
    color: colors.primary,
    fontSize: 15,
  },
  choice: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 2,
  },
  choiceSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  choiceTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  choiceMeta: {
    fontSize: 13,
    color: colors.textMuted,
  },
  enrolled: {
    fontSize: 14,
    color: colors.successText,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkLabel: {
    fontSize: 15,
    color: colors.text,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  checkboxOn: {
    backgroundColor: colors.primary,
  },
  success: {
    color: colors.successText,
    fontSize: 15,
    lineHeight: 21,
  },
  error: {
    color: colors.dangerText,
    fontSize: 15,
    lineHeight: 21,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 720,
    maxHeight: '90%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalHeaderSide: {
    width: 32,
  },
  modalTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalClose: {
    color: colors.text,
    fontSize: 28,
    lineHeight: 28,
    fontWeight: '400',
  },
  modalList: {
    flexGrow: 0,
  },
  modalNome: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  modalNomeTexto: {
    flex: 1,
    flexShrink: 1,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    color: colors.text,
  },
  iconButton: {
    width: 40,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  eyeButton: {
    width: 52,
    height: 32,
  },
  plusButton: {
    width: 32,
    height: 32,
  },
  iconButtonOn: {
    backgroundColor: 'transparent',
  },
  statusAcao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalTurmas: {
    gap: 8,
    paddingBottom: 12,
    paddingLeft: 12,
  },
  modalTurmaBloco: {
    gap: 8,
  },
  modalForm: {
    gap: 8,
  },
  modalidadeNome: {
    fontWeight: '700',
  },
  listaEspera: {
    color: colors.danger,
    fontWeight: '700',
  },
  aguardando: {
    color: colors.primary,
    fontWeight: '700',
  },
  inclusaoCard: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '90%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 16,
    gap: 12,
  },
  inclusaoTitulo: {
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    textDecorationLine: 'underline',
  },
  inclusaoNome: {
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },
  inclusaoLista: {
    gap: 12,
  },
  inclusaoItem: {
    gap: 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 10,
  },
  fechar: {
    alignSelf: 'center',
    backgroundColor: '#111827',
    borderRadius: radius.md,
    paddingHorizontal: 28,
    paddingVertical: 12,
  },
  fecharTexto: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  modalTurma: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
});
