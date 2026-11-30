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
  View,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { ListaHorizontal } from '@/components/lista-horizontal';
import { colors, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import { excluirHorario, fetchEvento, fetchHorarios } from '@/services/matricula-service';
import type { Evento, Horario } from '@/types/matricula';

const DIAS = [
  { id: 'segunda', sigla: 'Seg' },
  { id: 'terca', sigla: 'Ter' },
  { id: 'quarta', sigla: 'Qua' },
  { id: 'quinta', sigla: 'Qui' },
  { id: 'sexta', sigla: 'Sex' },
  { id: 'sabado', sigla: 'Sab' },
  { id: 'domingo', sigla: 'Dom' },
] as const;

function horaFormatada(item: Horario) {
  return `${item.hora}:${String(item.minutos).padStart(2, '0')}`;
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
  const [evento, setEvento] = useState<Evento | null>(null);
  const [lista, setLista] = useState<Horario[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState<Horario | null>(null);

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
      const [eventoCarregado, horarios] = await Promise.all([
        fetchEvento(eventosId),
        fetchHorarios(eventosId),
      ]);
      setEvento(eventoCarregado);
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

  const visiveis = useMemo(
    () =>
      [...lista].sort(
        (a, b) =>
          a.esporte.localeCompare(b.esporte, 'pt-BR') ||
          a.turma.localeCompare(b.turma, 'pt-BR') ||
          a.hora - b.hora ||
          a.minutos - b.minutos,
      ),
    [lista],
  );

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
        <View style={styles.card}>
          <Text style={styles.titulo}>Lista de Horários</Text>
          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          {erro && !excluindo ? <Text style={styles.erro}>{erro}</Text> : null}
          <ListaHorizontal larguraMinima={1100} preencher={false}>
            <View style={styles.tabela}>
              <View style={styles.cabeca}>
                <Text style={[styles.cabecaTexto, styles.colModalidade]}>Modalidade</Text>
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
                  <Text style={[styles.celula, styles.colModalidade, styles.modalidade]}>{item.esporte}</Text>
                  <Text style={[styles.celula, styles.colTurma]}>{item.turma}</Text>
                  <Text style={[styles.celula, styles.colHora]}>{horaFormatada(item)}</Text>
                  {DIAS.map((dia) => (
                    <View key={dia.id} style={styles.colDia}>
                      <Marcado ativo={item[dia.id]} />
                    </View>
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
    flexGrow: 1.2,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  colTurma: {
    flexGrow: 2,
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
    flexGrow: 0.35,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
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
  desabilitado: {
    opacity: 0.5,
  },
});
