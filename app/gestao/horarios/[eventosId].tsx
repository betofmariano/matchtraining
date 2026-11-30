import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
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
import { criarHorario, fetchEsportes, fetchEvento, fetchTurmas } from '@/services/matricula-service';
import type { Esporte, Evento, Turma } from '@/types/matricula';

const DIAS = [
  { id: 'segunda', label: 'Segunda Feira' },
  { id: 'terca', label: 'Terça Feira' },
  { id: 'quarta', label: 'Quarta Feira' },
  { id: 'quinta', label: 'Quinta Feira' },
  { id: 'sexta', label: 'Sexta Feira' },
  { id: 'sabado', label: 'Sábado' },
  { id: 'domingo', label: 'Domingo' },
] as const;

type DiaId = (typeof DIAS)[number]['id'];

const DIAS_VAZIOS: Record<DiaId, boolean> = {
  segunda: false,
  terca: false,
  quarta: false,
  quinta: false,
  sexta: false,
  sabado: false,
  domingo: false,
};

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

function Grade() {
  return (
    <View style={styles.grade}>
      {Array.from({ length: 9 }, (_, indice) => (
        <View key={indice} style={styles.gradeCelula} />
      ))}
    </View>
  );
}

function campoTempo(valor: string, maximo: number) {
  const digitos = valor.replace(/\D/g, '').slice(0, 2);
  if (!digitos) {
    return '';
  }

  return String(Math.min(maximo, Number(digitos)));
}

export default function CadastroHorariosScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const { user, ready } = useAuth();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [esportes, setEsportes] = useState<Esporte[]>([]);
  const [turmas, setTurmas] = useState<Turma[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [esporteId, setEsporteId] = useState('');
  const [turmaId, setTurmaId] = useState('');
  const [hora, setHora] = useState('00');
  const [minutos, setMinutos] = useState('00');
  const [dias, setDias] = useState(DIAS_VAZIOS);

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

    Promise.all([fetchEvento(eventosId), fetchEsportes(eventosId), fetchTurmas(eventosId)])
      .then(([eventoCarregado, modalidades, turmasCarregadas]) => {
        if (!ativo) {
          return;
        }

        setEvento(eventoCarregado);
        setEsportes(modalidades);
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
  }, [eventosId]);

  const turmasDaModalidade = useMemo(
    () => turmas.filter((item) => String(item.esportes_id) === esporteId),
    [esporteId, turmas],
  );

  function irParaLista() {
    router.push({ pathname: '/gestao/lista-horarios/[eventosId]', params: { eventosId: String(eventosId) } });
  }

  async function salvar() {
    const horaNumero = Number(hora);
    const minutoNumero = Number(minutos);
    const algumDia = Object.values(dias).some(Boolean);

    if (!esporteId || !turmaId) {
      setErro('Selecione a modalidade e a turma.');
      setOk(null);
      return;
    }

    if (!Number.isInteger(horaNumero) || horaNumero < 0 || horaNumero > 23) {
      setErro('Informe uma hora entre 00 e 23.');
      setOk(null);
      return;
    }

    if (!Number.isInteger(minutoNumero) || minutoNumero < 0 || minutoNumero > 59) {
      setErro('Informe os minutos entre 00 e 59.');
      setOk(null);
      return;
    }

    if (!algumDia) {
      setErro('Marque pelo menos um dia da atividade.');
      setOk(null);
      return;
    }

    setSalvando(true);
    setErro(null);
    setOk(null);

    try {
      await criarHorario({
        eventosId,
        esportesId: Number(esporteId),
        turmasId: Number(turmaId),
        hora: horaNumero,
        minutos: minutoNumero,
        ...dias,
      });
      setHora('00');
      setMinutos('00');
      setDias(DIAS_VAZIOS);
      setOk('Horário cadastrado.');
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
          <Text style={styles.voltarHeader}>Gestão</Text>
        </Pressable>
        <CabecalhoUsuario
          onVoltar={() => router.push({ pathname: '/gestao/[eventosId]', params: { eventosId: String(eventosId) } })}
        />
      </View>

      <ScrollView contentContainerStyle={styles.page}>
        {!ready || !user ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
        <View style={styles.card}>
          <Text style={styles.titulo}>Cadastro de Horários</Text>
          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          <Dropdown
            label="Modalidade"
            value={esporteId}
            placeholder="Selecione a modalidade"
            options={esportes.map((item) => ({ value: String(item.id), label: item.esporte }))}
            onChange={(next) => {
              setEsporteId(next);
              setTurmaId('');
            }}
          />
          <Dropdown
            label="Turma"
            value={turmaId}
            placeholder="Selecione a turma"
            disabled={!esporteId}
            options={turmasDaModalidade.map((item) => ({ value: String(item.id), label: item.turma }))}
            onChange={setTurmaId}
          />
          <Text style={styles.secao}>Horário</Text>
          <View style={styles.tempo}>
            <TextInput
              accessibilityLabel="Hora"
              value={hora}
              onChangeText={(valor) => setHora(campoTempo(valor, 23))}
              onBlur={() => setHora((valor) => (valor === '' ? '00' : valor.padStart(2, '0')))}
              keyboardType="number-pad"
              maxLength={2}
              style={styles.tempoCampo}
            />
            <Text style={styles.separador}>:</Text>
            <TextInput
              accessibilityLabel="Minutos"
              value={minutos}
              onChangeText={(valor) => setMinutos(campoTempo(valor, 59))}
              onBlur={() => setMinutos((valor) => (valor === '' ? '00' : valor.padStart(2, '0')))}
              keyboardType="number-pad"
              maxLength={2}
              style={styles.tempoCampo}
            />
          </View>
          <Text style={styles.secao}>Marque os dias da atividade</Text>
          <View style={styles.dias}>
            {DIAS.map((dia) => (
              <Caixa
                key={dia.id}
                marcado={dias[dia.id]}
                label={dia.label}
                onPress={() => setDias((atual) => ({ ...atual, [dia.id]: !atual[dia.id] }))}
              />
            ))}
          </View>
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}
          {ok ? <Text style={styles.ok}>{ok}</Text> : null}
          <View style={styles.acoes}>
            <Pressable
              accessibilityRole="button"
              style={({ hovered, pressed }) => [styles.outline, (hovered || pressed) && styles.outlineHover]}
              onPress={() => router.push({ pathname: '/gestao/[eventosId]', params: { eventosId: String(eventosId) } })}
            >
              <Text style={styles.outlineTexto}>‹ Voltar</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={salvando}
              style={({ hovered, pressed }) => [
                styles.salvar,
                (hovered || pressed) && styles.salvarHover,
                salvando && styles.desabilitado,
              ]}
              onPress={() => void salvar()}
            >
              <Text style={styles.salvarTexto}>{salvando ? 'Salvando...' : '✓ Salvar'}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Lista de Horários"
              style={({ hovered, pressed }) => [styles.listaBotao, (hovered || pressed) && styles.outlineHover]}
              onPress={irParaLista}
            >
              <Grade />
            </Pressable>
          </View>
        </View>
        )}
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
  voltarHeader: {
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
    maxWidth: 440,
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
  secao: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  tempo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  tempoCampo: {
    width: 64,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: 10,
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  separador: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
  },
  dias: {
    alignSelf: 'center',
    gap: 10,
  },
  check: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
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
  erro: {
    color: colors.dangerText,
    textAlign: 'center',
  },
  ok: {
    color: colors.successText,
    textAlign: 'center',
    fontWeight: '700',
  },
  acoes: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  outline: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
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
  salvar: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  salvarHover: {
    backgroundColor: colors.primaryHover,
  },
  salvarTexto: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  desabilitado: {
    opacity: 0.5,
  },
  listaBotao: {
    width: 46,
    height: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  grade: {
    width: 18,
    height: 18,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
  },
  gradeCelula: {
    width: 4,
    height: 4,
    borderRadius: 1,
    backgroundColor: colors.text,
  },
});
