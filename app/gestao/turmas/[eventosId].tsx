import Feather from '@expo/vector-icons/Feather';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CabecalhoUsuario } from '@/components/cabecalho-usuario';

import { Dropdown } from '@/components/dropdown';
import { colors, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import { criarTurma, fetchEsportes, fetchEvento } from '@/services/matricula-service';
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

export default function CadastroTurmasScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const { user, ready } = useAuth();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [esportes, setEsportes] = useState<Esporte[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [esporteId, setEsporteId] = useState('');
  const [turma, setTurma] = useState('');
  const [liberada, setLiberada] = useState(false);
  const [espera, setEspera] = useState(false);
  const [observacao, setObservacao] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [ok, setOk] = useState<string | null>(null);

  useEffect(() => {
    if (ready && !user) {
      router.replace('/login');
    }
  }, [ready, router, user]);

  useEffect(() => {
    if (!Number.isFinite(eventosId) || eventosId <= 0) {
      setErro('Evento inválido.');
      setCarregando(false);
      return;
    }

    let ativo = true;
    setCarregando(true);
    setErro(null);

    Promise.all([fetchEvento(eventosId), fetchEsportes(eventosId)])
      .then(([eventoCarregado, modalidades]) => {
        if (!ativo) {
          return;
        }

        setEvento(eventoCarregado);
        setEsportes(modalidades);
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
  }, [eventosId]);

  const podeSalvar = Boolean(esporteId) && Boolean(turma.trim()) && !salvando;

  async function confirmar() {
    if (!podeSalvar) {
      return;
    }

    setSalvando(true);
    setErro(null);
    setOk(null);

    try {
      await criarTurma({
        eventosId,
        esportesId: Number(esporteId),
        turma,
        inscricaoLiberada: liberada,
        listaEspera: espera,
        observacao,
      });
      setEsporteId('');
      setTurma('');
      setLiberada(false);
      setEspera(false);
      setObservacao('');
      setOk('Turma cadastrada.');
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
          <Text style={styles.titulo}>Turmas</Text>
          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          <Dropdown
            value={esporteId}
            placeholder="selecionar Modalidade"
            options={esportes.map((item) => ({ value: String(item.id), label: item.esporte }))}
            onChange={setEsporteId}
          />
          <TextInput
            value={turma}
            onChangeText={setTurma}
            placeholder="adicionar Turma"
            placeholderTextColor={colors.placeholder}
            style={styles.input}
          />
          <Text style={styles.label}>Observação</Text>
          <TextInput
            value={observacao}
            onChangeText={setObservacao}
            placeholder="escreva aqui os dias e horários da turma"
            placeholderTextColor={colors.placeholder}
            multiline
            textAlignVertical="top"
            style={[styles.input, styles.observacao]}
          />
          <Caixa marcado={liberada} onPress={() => setLiberada((valor) => !valor)} label="Inscrição Liberada" />
          <Caixa marcado={espera} onPress={() => setEspera((valor) => !valor)} label="Lista de Espera" />
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}
          {ok ? <Text style={styles.ok}>{ok}</Text> : null}
          <Pressable
            accessibilityRole="button"
            disabled={!podeSalvar}
            style={({ hovered, pressed }) => [
              styles.confirmar,
              (hovered || pressed) && podeSalvar && styles.confirmarHover,
              !podeSalvar && styles.desabilitado,
            ]}
            onPress={() => void confirmar()}
          >
            <Text style={styles.confirmarTexto}>{salvando ? 'Salvando...' : 'adicionar Turma'}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={({ hovered, pressed }) => [styles.lista, (hovered || pressed) && styles.listaHover]}
            onPress={() =>
              router.push({ pathname: '/gestao/lista-turmas/[eventosId]', params: { eventosId: String(eventosId) } })
            }
          >
            <Feather name="list" size={22} color={colors.surface} />
            <Text style={styles.listaTexto}>Lista de Turmas</Text>
          </Pressable>
        </View>
      </ScrollView>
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
    maxWidth: 760,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 20,
    gap: 14,
  },
  titulo: {
    color: colors.text,
    fontSize: 24,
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
    minHeight: 140,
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
  ok: {
    color: colors.successText,
    textAlign: 'center',
    fontWeight: '700',
  },
  lista: {
    alignSelf: 'center',
    width: 200,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  listaHover: {
    backgroundColor: colors.primaryHover,
  },
  listaTexto: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
});
