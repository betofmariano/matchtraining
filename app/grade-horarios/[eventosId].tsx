import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { ListaHorizontal } from '@/components/lista-horizontal';
import { Dropdown } from '@/components/dropdown';
import { colors, radius } from '@/constants/theme';
import { getSafeMessage } from '@/services/api';
import { fetchEvento, fetchHorarios } from '@/services/matricula-service';
import type { Evento, Horario } from '@/types/matricula';

const DIAS = [
  { key: 'segunda', label: 'Segunda', curto: 'Seg' },
  { key: 'terca', label: 'Terça', curto: 'Ter' },
  { key: 'quarta', label: 'Quarta', curto: 'Qua' },
  { key: 'quinta', label: 'Quinta', curto: 'Qui' },
  { key: 'sexta', label: 'Sexta', curto: 'Sex' },
  { key: 'sabado', label: 'Sábado', curto: 'Sáb' },
  { key: 'domingo', label: 'Domingo', curto: 'Dom' },
] as const;

type DiaKey = (typeof DIAS)[number]['key'];

type LinhaGrade = {
  hora: number;
  minutos: number;
  label: string;
  dias: Record<DiaKey, boolean>;
};

function horaLabel(hora: number, minutos: number) {
  return `${String(hora).padStart(2, '0')}:${String(minutos).padStart(2, '0')}`;
}

function diasVazios(): Record<DiaKey, boolean> {
  return {
    segunda: false,
    terca: false,
    quarta: false,
    quinta: false,
    sexta: false,
    sabado: false,
    domingo: false,
  };
}

function montarGrade(horarios: Horario[]): LinhaGrade[] {
  const linhas = new Map<string, LinhaGrade>();

  for (const horario of horarios) {
    const chave = `${horario.hora}:${horario.minutos}`;
    const linha = linhas.get(chave) ?? {
      hora: horario.hora,
      minutos: horario.minutos,
      label: horaLabel(horario.hora, horario.minutos),
      dias: diasVazios(),
    };

    for (const dia of DIAS) {
      if (horario[dia.key]) {
        linha.dias[dia.key] = true;
      }
    }

    linhas.set(chave, linha);
  }

  return [...linhas.values()].sort((a, b) => a.hora - b.hora || a.minutos - b.minutos);
}

export default function GradeHorariosScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const [evento, setEvento] = useState<Evento | null>(null);
  const [horarios, setHorarios] = useState<Horario[]>([]);
  const [esporteId, setEsporteId] = useState('');
  const [turmaId, setTurmaId] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!Number.isFinite(eventosId) || eventosId <= 0) {
      setErro('Evento inválido.');
      setCarregando(false);
      return;
    }

    let ativo = true;

    Promise.all([fetchEvento(eventosId), fetchHorarios(eventosId)])
      .then(([eventoCarregado, lista]) => {
        if (!ativo) {
          return;
        }

        setEvento(eventoCarregado);
        setHorarios(lista);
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

  const modalidades = useMemo(() => {
    const mapa = new Map<number, string>();

    for (const horario of horarios) {
      if (horario.esportes_id > 0 && !mapa.has(horario.esportes_id)) {
        mapa.set(horario.esportes_id, horario.esporte || `Modalidade ${horario.esportes_id}`);
      }
    }

    return [...mapa.entries()]
      .map(([id, label]) => ({ value: String(id), label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  }, [horarios]);

  const turmas = useMemo(() => {
    const mapa = new Map<number, string>();

    for (const horario of horarios) {
      if (String(horario.esportes_id) !== esporteId || horario.turmas_id <= 0 || mapa.has(horario.turmas_id)) {
        continue;
      }

      mapa.set(horario.turmas_id, horario.turma || `Turma ${horario.turmas_id}`);
    }

    return [...mapa.entries()]
      .map(([id, label]) => ({ value: String(id), label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  }, [horarios, esporteId]);

  const grade = useMemo(
    () => montarGrade(horarios.filter((item) => String(item.turmas_id) === turmaId)),
    [horarios, turmaId],
  );

  function escolherModalidade(valor: string) {
    setEsporteId(valor);
    setTurmaId('');
  }

  function voltarEvento() {
    router.push({ pathname: '/evento/[eventosId]', params: { eventosId: String(eventosId) } });
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="link" accessibilityLabel="Ir para o evento" onPress={voltarEvento}>
          {evento?.logoUrl ? (
            <Image source={{ uri: evento.logoUrl }} style={styles.logo} resizeMode="contain" />
          ) : (
            <View style={styles.logo} />
          )}
        </Pressable>
        <Text style={styles.titulo}>Grade de{'\n'}Horários</Text>
        <CabecalhoUsuario empurrar={false} onVoltar={voltarEvento} />
      </View>

      <ScrollView contentContainerStyle={styles.page}>
        {carregando ? <ActivityIndicator color={colors.primary} /> : null}
        {erro ? <Text style={styles.erro}>{erro}</Text> : null}
        {!carregando && !erro ? (
          <View style={styles.miolo}>
            <View style={styles.cabecalhoLocal}>
              <Text style={styles.local}>{evento?.nomeLocal || evento?.evento || 'Evento'}</Text>
              <BotaoFechar onPress={voltarEvento} />
            </View>
            <Dropdown
              value={esporteId}
              placeholder={modalidades.length === 0 ? 'Nenhuma modalidade cadastrada' : 'Selecione a modalidade'}
              options={modalidades}
              disabled={modalidades.length === 0}
              onChange={escolherModalidade}
            />
            <Dropdown
              value={turmaId}
              placeholder={esporteId && turmas.length === 0 ? 'Nenhuma turma cadastrada' : 'Selecione a turma'}
              options={turmas}
              disabled={!esporteId || turmas.length === 0}
              onChange={setTurmaId}
            />
            {!esporteId ? (
              <Text style={styles.aviso}>Selecione a modalidade e a turma para visualizar a grade.</Text>
            ) : !turmaId ? (
              <Text style={styles.aviso}>Selecione a turma para visualizar a grade.</Text>
            ) : grade.length === 0 ? (
              <Text style={styles.aviso}>Nenhum horário cadastrado.</Text>
            ) : (
              <ListaHorizontal larguraMinima={644} preencher={false}>
                <View style={styles.tabela}>
                  <View style={styles.linha}>
                    <View style={[styles.celula, styles.colunaHora]}>
                      <Text style={styles.cabeca}>Horário</Text>
                    </View>
                    {DIAS.map((dia) => (
                      <View key={dia.key} style={[styles.celula, styles.colunaDia]}>
                        <Text style={styles.cabeca}>{dia.label}</Text>
                      </View>
                    ))}
                  </View>
                  {grade.map((linha) => (
                    <View key={linha.label} style={styles.linha}>
                      <View style={[styles.celula, styles.colunaHora]}>
                        <Text style={styles.hora}>{linha.label}</Text>
                      </View>
                      {DIAS.map((dia) => (
                        <View key={dia.key} style={[styles.celula, styles.colunaDia]}>
                          {linha.dias[dia.key] ? (
                            <Ionicons name="checkmark-circle" size={26} color={colors.primary} />
                          ) : null}
                        </View>
                      ))}
                    </View>
                  ))}
                </View>
              </ListaHorizontal>
            )}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function BotaoFechar({ onPress }: { onPress: () => void }) {
  const ref = useRef<View>(null);
  const [focado, setFocado] = useState(false);

  useEffect(() => {
    const node = ref.current as unknown as HTMLElement | null;

    if (!node || typeof node.addEventListener !== 'function') {
      return;
    }

    const marcar = () => setFocado(true);
    const limpar = () => setFocado(false);
    node.addEventListener('focus', marcar);
    node.addEventListener('blur', limpar);

    return () => {
      node.removeEventListener('focus', marcar);
      node.removeEventListener('blur', limpar);
    };
  }, []);

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel="Fechar"
      onPress={onPress}
      style={({ hovered, pressed }) => [styles.fechar, (hovered || pressed) && styles.fecharHover, focado && styles.fecharFoco]}
    >
      <Text style={styles.fecharTexto}>Fechar</Text>
    </Pressable>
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
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: 52,
    height: 52,
  },
  titulo: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 18,
  },
  page: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  miolo: {
    width: '100%',
    maxWidth: 760,
    gap: 14,
  },
  cabecalhoLocal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  local: {
    flex: 1,
    color: colors.primary,
    fontSize: 18,
    fontWeight: '700',
  },
  fechar: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  fecharHover: {
    backgroundColor: colors.primarySoft,
  },
  fecharFoco: {
    borderWidth: 2,
    boxShadow: `0 0 0 3px ${colors.primary}`,
  },
  fecharTexto: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  aviso: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    paddingVertical: 24,
  },
  erro: {
    color: colors.dangerText,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  gradeCheia: {
    width: '100%',
  },
  tabelaCelular: {
    width: '100%',
    minWidth: 0,
  },
  colunaHoraCelular: {
    width: 58,
    paddingHorizontal: 2,
  },
  colunaDiaCelular: {
    flex: 1,
    width: undefined,
    minWidth: 0,
    paddingHorizontal: 1,
  },
  cabecaCelular: {
    width: '100%',
    fontSize: 12,
    lineHeight: 16,
  },
  tabela: {
    minWidth: 640,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  linha: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  celula: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  colunaHora: {
    width: 84,
  },
  colunaDia: {
    width: 80,
  },
  cabeca: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  hora: {
    color: colors.text,
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '700',
  },
});
