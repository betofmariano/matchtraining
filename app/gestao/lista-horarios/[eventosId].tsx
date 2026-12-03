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
  useWindowDimensions,
  View,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { Dropdown } from '@/components/dropdown';
import { ListaHorizontal } from '@/components/lista-horizontal';
import { colors, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import { excluirHorario, atualizarHorario, fetchEsportes, fetchEvento, fetchHorarios } from '@/services/matricula-service';
import type { Esporte, Evento, Horario } from '@/types/matricula';

const LARGURA_MINIMA = 1100;
const FLEX_MODALIDADE = 1.2;
const FLEX_TURMA = 2;
const FLEX_DIA = 0.35;
const FLEX_TOTAL = FLEX_MODALIDADE + FLEX_TURMA + FLEX_DIA * 7;

function larguraColunaModalidade(larguraTabela: number) {
  const fixos = 16 + 64 + 44;
  const flexEspaco = Math.max(0, larguraTabela - fixos);
  return Math.round((flexEspaco * FLEX_MODALIDADE) / FLEX_TOTAL);
}

const DIAS = [
  { id: 'segunda', sigla: 'Seg', nome: 'segunda-feira' },
  { id: 'terca', sigla: 'Ter', nome: 'terça-feira' },
  { id: 'quarta', sigla: 'Qua', nome: 'quarta-feira' },
  { id: 'quinta', sigla: 'Qui', nome: 'quinta-feira' },
  { id: 'sexta', sigla: 'Sex', nome: 'sexta-feira' },
  { id: 'sabado', sigla: 'Sab', nome: 'sábado' },
  { id: 'domingo', sigla: 'Dom', nome: 'domingo' },
] as const;

type DiaId = (typeof DIAS)[number]['id'];

type Alternancia = {
  horario: Horario;
  dia: DiaId;
};

function horaFormatada(item: Horario) {
  return `${item.hora}:${String(item.minutos).padStart(2, '0')}`;
}

function textoAlternancia(pedido: Alternancia) {
  const nome = DIAS.find((dia) => dia.id === pedido.dia)?.nome ?? pedido.dia;
  const acao = pedido.horario[pedido.dia] ? 'Desmarcar' : 'Marcar';
  return `${acao} ${nome} do horário ${horaFormatada(pedido.horario)} de ${pedido.horario.turma}?`;
}

function rotuloDia(item: Horario, dia: DiaId) {
  const nome = DIAS.find((atual) => atual.id === dia)?.nome ?? dia;
  const acao = item[dia] ? 'Desmarcar' : 'Marcar';
  return `${acao} ${nome} do horário ${horaFormatada(item)} de ${item.turma}`;
}

function Marcado({ ativo }: { ativo: boolean }) {
  return (
    <View style={[styles.caixa, ativo && styles.caixaOn]}>
      {ativo ? <Text style={styles.marca}>✓</Text> : null}
    </View>
  );
}

export default function ListaHorariosScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const { user, ready } = useAuth();
  const { width } = useWindowDimensions();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [esportes, setEsportes] = useState<Esporte[]>([]);
  const [lista, setLista] = useState<Horario[]>([]);
  const [modalidadeId, setModalidadeId] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState<Horario | null>(null);
  const [alternando, setAlternando] = useState<Alternancia | null>(null);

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
      const [eventoCarregado, modalidades, horarios] = await Promise.all([
        fetchEvento(eventosId),
        fetchEsportes(eventosId),
        fetchHorarios(eventosId),
      ]);
      setEvento(eventoCarregado);
      setEsportes(modalidades);
      setLista(horarios);
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setCarregando(false);
    }
  }, [eventosId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const modalidadeFiltrada = Boolean(modalidadeId);
  const rolando = width < LARGURA_MINIMA;
  const larguraTabela = rolando ? LARGURA_MINIMA : Math.max(280, width - 72);
  const colunaModalidade = larguraColunaModalidade(larguraTabela);
  const larguraMinima = modalidadeFiltrada ? Math.max(280, larguraTabela - colunaModalidade) : LARGURA_MINIMA;
  const maxWidthCard = modalidadeFiltrada && !rolando ? Math.max(320, width - 32 - colunaModalidade) : undefined;

  const visiveis = useMemo(
    () =>
      [...lista]
        .filter((item) => !modalidadeId || String(item.esportes_id) === modalidadeId)
        .sort(
          (a, b) =>
            a.esporte.localeCompare(b.esporte, 'pt-BR') ||
            a.turma.localeCompare(b.turma, 'pt-BR') ||
            a.hora - b.hora ||
            a.minutos - b.minutos,
        ),
    [lista, modalidadeId],
  );

  function pedirAlternancia(item: Horario, dia: DiaId) {
    if (salvando) {
      return;
    }

    setAlternando({ horario: item, dia });
    setErro(null);
  }

  function cancelarAlternancia() {
    if (salvando) {
      return;
    }

    setAlternando(null);
    setErro(null);
  }

  async function confirmarAlternancia() {
    if (!alternando || salvando) {
      return;
    }

    const { horario, dia } = alternando;
    const proximo = !horario[dia];

    setSalvando(true);
    setErro(null);

    try {
      await atualizarHorario({
        horario,
        segunda: dia === 'segunda' ? proximo : horario.segunda,
        terca: dia === 'terca' ? proximo : horario.terca,
        quarta: dia === 'quarta' ? proximo : horario.quarta,
        quinta: dia === 'quinta' ? proximo : horario.quinta,
        sexta: dia === 'sexta' ? proximo : horario.sexta,
        sabado: dia === 'sabado' ? proximo : horario.sabado,
        domingo: dia === 'domingo' ? proximo : horario.domingo,
      });
      setLista((atual) => atual.map((item) => (item.id === horario.id ? { ...item, [dia]: proximo } : item)));
      setAlternando(null);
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
      await excluirHorario(excluindo.id);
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
          onPress={() =>
            router.push({ pathname: '/gestao/horarios/[eventosId]', params: { eventosId: String(eventosId) } })
          }
        >
          <Text style={styles.voltar}>Horários</Text>
        </Pressable>
        <CabecalhoUsuario
          onVoltar={() =>
            router.push({ pathname: '/gestao/horarios/[eventosId]', params: { eventosId: String(eventosId) } })
          }
        />
      </View>

      <ScrollView contentContainerStyle={styles.page}>
        {!ready || !user ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
        <View style={[styles.card, maxWidthCard != null && { maxWidth: maxWidthCard }]}>
          <Text style={styles.titulo}>Lista de Horários</Text>
          <View style={styles.filtros}>
            <Dropdown
              value={modalidadeId}
              placeholder="selecionar Modalidade"
              options={esportes.map((item) => ({ value: String(item.id), label: item.esporte }))}
              onChange={setModalidadeId}
            />
          </View>
          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          {erro && !excluindo && !alternando ? <Text style={styles.erro}>{erro}</Text> : null}
          <ListaHorizontal larguraMinima={larguraMinima} preencher={false}>
            <View style={styles.tabela}>
              <View style={styles.cabeca}>
                {modalidadeFiltrada ? null : (
                  <Text style={[styles.cabecaTexto, styles.colModalidade]}>Modalidade</Text>
                )}
                <Text style={[styles.cabecaTexto, styles.colTurma]}>Turma</Text>
                <Text style={[styles.cabecaTexto, styles.colHora]}>Hora</Text>
                {DIAS.map((dia) => (
                  <Text key={dia.id} style={[styles.cabecaTexto, styles.colDia, styles.centro]}>
                    {dia.sigla}
                  </Text>
                ))}
                <Text style={[styles.cabecaTexto, styles.colExcluir, styles.centro]}>Excl</Text>
              </View>
              {!carregando && visiveis.length === 0 ? (
                <Text style={styles.vazio}>Nenhum horário cadastrado.</Text>
              ) : null}
              {visiveis.map((item) => (
                <View key={item.id} style={styles.linha}>
                  {modalidadeFiltrada ? null : (
                    <Text style={[styles.celula, styles.colModalidade, styles.modalidade]}>{item.esporte}</Text>
                  )}
                  <Text style={[styles.celula, styles.colTurma]}>{item.turma}</Text>
                  <Text style={[styles.celula, styles.colHora]}>{horaFormatada(item)}</Text>
                  {DIAS.map((dia) => (
                    <Pressable
                      key={dia.id}
                      accessibilityRole="button"
                      accessibilityLabel={rotuloDia(item, dia.id)}
                      style={({ hovered }) => [styles.colDia, styles.diaBotao, hovered && styles.diaHover]}
                      onPress={() => pedirAlternancia(item, dia.id)}
                    >
                      <Marcado ativo={item[dia.id]} />
                    </Pressable>
                  ))}
                  <View style={styles.colExcluir}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Excluir horário ${horaFormatada(item)} de ${item.turma}`}
                      style={({ hovered }) => [styles.acao, hovered && styles.acaoHover]}
                      onPress={() => {
                        setErro(null);
                        setExcluindo(item);
                      }}
                    >
                      <MaterialIcons name="delete" size={28} color={colors.danger} />
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          </ListaHorizontal>
        </View>
        )}
      </ScrollView>

      <Modal visible={alternando != null} transparent animationType="fade" onRequestClose={cancelarAlternancia}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitulo}>Confirmar alteração</Text>
            <Text style={styles.aviso}>{alternando ? textoAlternancia(alternando) : ''}</Text>
            {erro ? <Text style={styles.erro}>{erro}</Text> : null}
            <View style={styles.modalAcoes}>
              <Pressable
                accessibilityRole="button"
                disabled={salvando}
                style={({ hovered, pressed }) => [styles.outline, (hovered || pressed) && styles.outlineHover]}
                onPress={cancelarAlternancia}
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
                onPress={() => void confirmarAlternancia()}
              >
                <Text style={styles.confirmarTexto}>{salvando ? 'Salvando...' : 'Confirmar'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={excluindo != null} transparent animationType="fade" onRequestClose={() => setExcluindo(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitulo}>Excluir horário</Text>
            <Text style={styles.aviso}>
              Excluir {excluindo ? horaFormatada(excluindo) : ''} de {excluindo?.turma}?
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
                <Text style={styles.perigoTexto}>{salvando ? 'Excluindo...' : 'Excluir'}</Text>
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
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 28,
    textAlign: 'center',
  },
  filtros: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 320,
    gap: 12,
  },
  tabelaScroll: {
    alignSelf: 'stretch',
  },
  tabela: {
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
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  linha: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: colors.surface,
  },
  celula: {
    color: colors.text,
    fontSize: 14,
  },
  modalidade: {
    fontWeight: '700',
  },
  colModalidade: {
    flexGrow: FLEX_MODALIDADE,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  colTurma: {
    flexGrow: FLEX_TURMA,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  colHora: {
    width: 64,
    flexShrink: 0,
  },
  colExcluir: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colDia: {
    flexGrow: FLEX_DIA,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diaBotao: {
    alignSelf: 'stretch',
    minHeight: 36,
    borderRadius: radius.sm,
  },
  diaHover: {
    backgroundColor: colors.primarySoft,
  },
  centro: {
    textAlign: 'center',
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
  acao: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acaoHover: {
    backgroundColor: colors.dangerBg,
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
    height: '100%',
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modal: {
    width: '100%',
    maxWidth: 440,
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
  perigoTexto: {
    color: colors.surface,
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
    opacity: 0.5,
  },
});
