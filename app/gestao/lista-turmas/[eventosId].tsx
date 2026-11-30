import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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

import { Dropdown } from '@/components/dropdown';
import { colors, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import { atualizarTurma, excluirTurma, fetchEsportes, fetchEvento, fetchTurmas } from '@/services/matricula-service';
import type { Esporte, Evento, Turma } from '@/types/matricula';

function Caixa({ marcado, onPress, label }: { marcado: boolean; onPress: () => void; label: string }) {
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

function simNao(valor: boolean) {
  return valor ? 'sim' : 'não';
}

function normalizar(valor: string) {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export default function ListaTurmasScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const { user, ready } = useAuth();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [esportes, setEsportes] = useState<Esporte[]>([]);
  const [lista, setLista] = useState<Turma[]>([]);
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [editando, setEditando] = useState<Turma | null>(null);
  const [editEsporteId, setEditEsporteId] = useState('');
  const [editNome, setEditNome] = useState('');
  const [editLiberada, setEditLiberada] = useState(false);
  const [editEspera, setEditEspera] = useState(false);
  const [editObservacao, setEditObservacao] = useState('');
  const [excluindo, setExcluindo] = useState<Turma | null>(null);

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
      const [eventoCarregado, modalidades, turmas] = await Promise.all([
        fetchEvento(eventosId),
        fetchEsportes(eventosId),
        fetchTurmas(eventosId),
      ]);
      setEvento(eventoCarregado);
      setEsportes(modalidades);
      setLista(turmas);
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
    const filtradas = termo
      ? lista.filter((item) =>
          normalizar(`${item.esporte} ${item.turma} ${item.observacao}`).includes(termo),
        )
      : lista;

    return [...filtradas].sort(
      (a, b) => a.esporte.localeCompare(b.esporte, 'pt-BR') || a.turma.localeCompare(b.turma, 'pt-BR'),
    );
  }, [busca, lista]);

  function abrirEdicao(item: Turma) {
    setEditando(item);
    setEditEsporteId(String(item.esportes_id));
    setEditNome(item.turma);
    setEditLiberada(item.inscricaoLiberada);
    setEditEspera(item.listaEspera);
    setEditObservacao(item.observacao);
    setErro(null);
  }

  const esportesEdicao =
    editando && !esportes.some((item) => item.id === editando.esportes_id)
      ? [
          {
            id: editando.esportes_id,
            esporte: editando.esporte || 'Esporte',
            eventos_id: editando.eventos_id,
            inscricaoLiberada: true,
            inscricaoUnica: false,
            aceitaJustificativa: false,
            created_at: null,
          },
          ...esportes,
        ]
      : esportes;

  async function salvarEdicao() {
    if (!editando || !editNome.trim() || !editEsporteId || salvando) {
      return;
    }

    setSalvando(true);
    setErro(null);

    try {
      await atualizarTurma({
        turma: editando,
        esportesId: Number(editEsporteId),
        nome: editNome,
        inscricaoLiberada: editLiberada,
        listaEspera: editEspera,
        observacao: editObservacao,
      });
      setEditando(null);
      await carregar();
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
      await excluirTurma(excluindo.id);
      setExcluindo(null);
      await carregar();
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

      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.card}>
          <Text style={styles.titulo}>Lista de Turmas</Text>
          <TextInput
            value={busca}
            onChangeText={setBusca}
            placeholder="Procurar por categoria..."
            placeholderTextColor={colors.placeholder}
            style={styles.busca}
          />
          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          {erro && !editando && !excluindo ? <Text style={styles.erro}>{erro}</Text> : null}

          <ListaHorizontal larguraMinima={1100} preencher={false}>
            <View style={styles.tabela}>
              <View style={styles.cabeca}>
                <Text style={[styles.cabecaTexto, styles.colEsporte]}>Esporte</Text>
                <Text style={[styles.cabecaTexto, styles.colTurma]}>Turma</Text>
                <Text style={[styles.cabecaTexto, styles.colFlag]}>Liberado</Text>
                <Text style={[styles.cabecaTexto, styles.colFlag]}>Espera</Text>
                <Text style={[styles.cabecaTexto, styles.colObs]}>Observação</Text>
                <Text style={[styles.cabecaTexto, styles.colAcoes]}>Ações</Text>
              </View>
              {!carregando && visiveis.length === 0 ? (
                <Text style={styles.vazio}>Nenhuma turma encontrada.</Text>
              ) : null}
              {visiveis.map((item) => (
                <View key={item.id} style={styles.linha}>
                  <Text style={[styles.celula, styles.colEsporte, styles.modalidade]}>{item.esporte}</Text>
                  <Text style={[styles.celula, styles.colTurma]}>{item.turma}</Text>
                  <Text style={[styles.celula, styles.colFlag]}>{simNao(item.inscricaoLiberada)}</Text>
                  <Text style={[styles.celula, styles.colFlag]}>{simNao(item.listaEspera)}</Text>
                  <Text style={[styles.celula, styles.colObs]}>{item.observacao}</Text>
                  <View style={[styles.acoes, styles.colAcoes]}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Editar ${item.turma}`}
                      style={({ hovered }) => [styles.acao, hovered && styles.acaoHover]}
                      onPress={() => abrirEdicao(item)}
                    >
                      <Text style={styles.lapis}>✎</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Excluir ${item.turma}`}
                      style={({ hovered }) => [styles.acao, hovered && styles.acaoHover]}
                      onPress={() => setExcluindo(item)}
                    >
                      <Text style={styles.lixeira}>✕</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          </ListaHorizontal>
        </View>
      </ScrollView>

      <Modal visible={editando != null} transparent animationType="fade" onRequestClose={() => setEditando(null)}>
        <View style={styles.backdrop}>
          <ScrollView contentContainerStyle={styles.backdropScroll}>
            <View style={styles.modal}>
              <Text style={styles.modalTitulo}>Editar turma</Text>
              <Dropdown
                label="Esporte"
                value={editEsporteId}
                placeholder="Esporte"
                options={esportesEdicao.map((item) => ({ value: String(item.id), label: item.esporte }))}
                onChange={setEditEsporteId}
              />
              <Text style={styles.label}>Turma</Text>
              <TextInput
                value={editNome}
                onChangeText={setEditNome}
                placeholder="Turma"
                placeholderTextColor={colors.placeholder}
                style={styles.input}
              />
              <View style={styles.checks}>
                <Caixa marcado={editLiberada} onPress={() => setEditLiberada((valor) => !valor)} label="Inscrição Liberada" />
                <Caixa marcado={editEspera} onPress={() => setEditEspera((valor) => !valor)} label="Lista de Espera" />
              </View>
              <Text style={styles.label}>Observação</Text>
              <TextInput
                value={editObservacao}
                onChangeText={setEditObservacao}
                placeholder="Dias e horários"
                placeholderTextColor={colors.placeholder}
                multiline
                textAlignVertical="top"
                style={[styles.input, styles.observacao]}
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
                  disabled={!editNome.trim() || !editEsporteId || salvando}
                  style={({ hovered, pressed }) => [
                    styles.confirmar,
                    (hovered || pressed) && editNome.trim() && styles.confirmarHover,
                    (!editNome.trim() || !editEsporteId || salvando) && styles.desabilitado,
                  ]}
                  onPress={() => void salvarEdicao()}
                >
                  <Text style={styles.confirmarTexto}>{salvando ? 'Salvando...' : 'Salvar'}</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={excluindo != null} transparent animationType="fade" onRequestClose={() => setExcluindo(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitulo}>Excluir turma</Text>
            <Text style={styles.aviso}>Excluir {excluindo?.turma}?</Text>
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
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  card: {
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
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  busca: {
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
    flexGrow: 1,
  },
  tabela: {
    flexGrow: 1,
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
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  cabecaTexto: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  linha: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.surface,
  },
  celula: {
    color: colors.text,
    fontSize: 14,
  },
  modalidade: {
    fontWeight: '700',
  },
  colEsporte: {
    flexGrow: 1.1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  colTurma: {
    flexGrow: 1.4,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  colFlag: {
    width: 78,
    flexShrink: 0,
  },
  colObs: {
    flexGrow: 1.6,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  colAcoes: {
    width: 76,
    flexShrink: 0,
  },
  acoes: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  acao: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  acaoHover: {
    backgroundColor: colors.primarySoft,
  },
  lapis: {
    color: colors.primary,
    fontSize: 20,
    fontWeight: '700',
  },
  lixeira: {
    color: colors.danger,
    fontSize: 18,
    fontWeight: '700',
  },
  vazio: {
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
  },
  backdropScroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modal: {
    width: '100%',
    maxWidth: 560,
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
  label: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  observacao: {
    minHeight: 120,
  },
  checks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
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
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 16,
  },
  checkLabel: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  modalAcoes: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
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
    opacity: 0.5,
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
  aviso: {
    color: colors.text,
    fontSize: 16,
    textAlign: 'center',
  },
});
