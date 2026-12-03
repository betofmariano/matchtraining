import Feather from '@expo/vector-icons/Feather';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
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

import { colors, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import {
  atualizarEsporte,
  criarEsporte,
  excluirEsporte,
  fetchEsportes,
  fetchEvento,
} from '@/services/matricula-service';
import type { Esporte, Evento } from '@/types/matricula';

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

export default function ModalidadesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const { user, ready } = useAuth();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [lista, setLista] = useState<Esporte[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [liberada, setLiberada] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [editando, setEditando] = useState<Esporte | null>(null);
  const [editNome, setEditNome] = useState('');
  const [editLiberada, setEditLiberada] = useState(false);
  const [excluindo, setExcluindo] = useState<Esporte | null>(null);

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
      const [eventoCarregado, modalidades] = await Promise.all([
        fetchEvento(eventosId),
        fetchEsportes(eventosId),
      ]);
      setEvento(eventoCarregado);
      setLista(modalidades);
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setCarregando(false);
    }
  }, [eventosId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  function abrirEdicao(item: Esporte) {
    setEditando(item);
    setEditNome(item.esporte);
    setEditLiberada(item.inscricaoLiberada);
    setErro(null);
  }

  async function confirmar() {
    const texto = nome.trim();
    if (!texto || salvando) {
      return;
    }

    setSalvando(true);
    setErro(null);

    try {
      await criarEsporte({
        eventosId,
        esporte: texto,
        inscricaoLiberada: liberada,
        inscricaoUnica: true,
      });
      setNome('');
      setLiberada(false);
      await carregar();
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setSalvando(false);
    }
  }

  async function salvarEdicao() {
    if (!editando || !editNome.trim() || salvando) {
      return;
    }

    setSalvando(true);
    setErro(null);

    try {
      await atualizarEsporte({
        esporte: editando,
        nome: editNome,
        inscricaoLiberada: editLiberada,
        inscricaoUnica: true,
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
      await excluirEsporte(excluindo.id);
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
            router.push({ pathname: '/gestao/[eventosId]', params: { eventosId: String(eventosId) } })
          }
        >
          <Text style={styles.voltar}>Gestão</Text>
        </Pressable>
        <CabecalhoUsuario
          onVoltar={() => router.push({ pathname: '/gestao/[eventosId]', params: { eventosId: String(eventosId) } })}
        />
      </View>

      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.card}>
          <Text style={styles.titulo}>Modalidades</Text>
          <TextInput
            value={nome}
            onChangeText={setNome}
            placeholder="adicionar Modalidade"
            placeholderTextColor={colors.placeholder}
            style={styles.input}
          />
          <View style={styles.checks}>
            <Caixa marcado={liberada} onPress={() => setLiberada((valor) => !valor)} label="Inscrição Liberada" />
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={nome.length === 0 || salvando}
            style={({ hovered, pressed }) => [
              styles.confirmar,
              (hovered || pressed) && nome.length > 0 && styles.confirmarHover,
              (nome.length === 0 || salvando) && styles.desabilitado,
            ]}
            onPress={() => void confirmar()}
          >
            <Text style={styles.confirmarTexto}>
              {salvando && !editando ? 'Salvando...' : 'Adicionar Modalidade'}
            </Text>
          </Pressable>

          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}

          <View style={styles.tabela}>
            <View style={styles.cabeca}>
              <View style={styles.liberada} />
              <Text style={[styles.cabecaTexto, styles.colunaNome]}>Modalidade</Text>
              <Text style={styles.cabecaTexto}>Ações</Text>
            </View>
            <ScrollView style={styles.linhas} nestedScrollEnabled>
              {!carregando && lista.length === 0 ? (
                <Text style={styles.vazio}>Nenhuma modalidade cadastrada.</Text>
              ) : null}
              {lista.map((item) => (
                <View key={item.id} style={styles.linha}>
                  <View style={styles.liberada}>
                    {item.inscricaoLiberada ? (
                      <Text accessibilityLabel="Inscrição liberada" style={styles.tick}>
                        ✓
                      </Text>
                    ) : null}
                  </View>
                  <Text style={styles.nome}>{item.esporte}</Text>
                  <View style={styles.acoes}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Editar ${item.esporte}`}
                      style={({ hovered }) => [styles.acao, hovered && styles.acaoHover]}
                      onPress={() => abrirEdicao(item)}
                    >
                      <Text style={styles.lapis}>✎</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Excluir ${item.esporte}`}
                      style={({ hovered }) => [styles.acao, hovered && styles.acaoHover]}
                      onPress={() => setExcluindo(item)}
                    >
                      <Feather name="trash-2" size={22} color={colors.danger} />
                    </Pressable>
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </ScrollView>

      <Modal visible={editando != null} transparent animationType="fade" onRequestClose={() => setEditando(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitulo}>Editar modalidade</Text>
            <Text style={styles.label}>Esporte / Modalidade</Text>
            <TextInput
              value={editNome}
              onChangeText={setEditNome}
              placeholder="Esporte"
              placeholderTextColor={colors.placeholder}
              style={styles.input}
            />
            <View style={styles.checks}>
              <Caixa marcado={editLiberada} onPress={() => setEditLiberada((valor) => !valor)} label="Inscrição Liberada" />
            </View>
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
                disabled={!editNome.trim() || salvando}
                style={({ hovered, pressed }) => [
                  styles.confirmar,
                  styles.modalBotao,
                  (hovered || pressed) && editNome.trim() && styles.confirmarHover,
                  (!editNome.trim() || salvando) && styles.desabilitado,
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
            <Text style={styles.modalTitulo}>Excluir modalidade</Text>
            <Text style={styles.aviso}>Excluir {excluindo?.esporte}?</Text>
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
                style={({ hovered, pressed }) => [styles.perigo, (hovered || pressed) && styles.perigoHover, salvando && styles.desabilitado]}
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
    maxWidth: 600,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 20,
    gap: 12,
  },
  titulo: {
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
  checks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    gap: 12,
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
  marca: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 16,
  },
  caixaOn: {
    backgroundColor: colors.primary,
  },
  checkLabel: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  confirmar: {
    alignSelf: 'center',
    minWidth: 140,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 18,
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
  erro: {
    color: colors.dangerText,
    textAlign: 'center',
  },
  tabela: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  cabeca: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  cabecaTexto: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'left',
  },
  colunaNome: {
    flex: 1,
    textAlign: 'left',
  },
  linhas: {
    maxHeight: 360,
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 1,
    backgroundColor: colors.surface,
  },
  liberada: {
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tick: {
    color: colors.primary,
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 20,
  },
  nome: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
    textAlign: 'left',
  },
  acoes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 30,
  },
  vazio: {
    color: colors.textMuted,
    textAlign: 'center',
    padding: 16,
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
  modalAcoes: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  modalBotao: {
    alignSelf: 'auto',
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
