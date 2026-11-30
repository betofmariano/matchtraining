import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BarraProfessor } from '@/components/barra-professor';
import { colors, fonts, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import { fetchEventoGestores, gestorDaModalidade } from '@/services/usuarios';
import {
  fetchAula,
  fetchChamada,
  fetchEsportes,
  fetchEvento,
  fetchTurmas,
  marcarPresenca,
} from '@/services/matricula-service';
import type { Aula, ChamadaAluno, Evento } from '@/types/matricula';
import { gerarChamadaPdf } from '@/utils/gerar-chamada-pdf';
import { formatarDataAula } from '@/utils/relatorio-data';

const AMARELO = '#F5C400';
const LINHA = '#E8C56B';

export default function ListaPresencaScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ aulasId: string; eventosId?: string; esportesId?: string }>();
  const aulasId = Number(Array.isArray(params.aulasId) ? params.aulasId[0] : params.aulasId);
  const { user, ready } = useAuth();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [aula, setAula] = useState<Aula | null>(null);
  const [modalidade, setModalidade] = useState('');
  const [turma, setTurma] = useState('');
  const [linhas, setLinhas] = useState<ChamadaAluno[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupadoId, setOcupadoId] = useState<number | null>(null);
  const [gerandoPdf, setGerandoPdf] = useState(false);

  useEffect(() => {
    if (ready && !user) {
      router.replace('/login');
    }
  }, [ready, router, user]);

  useEffect(() => {
    if (!ready || !user) {
      return;
    }

    if (!Number.isFinite(aulasId) || aulasId <= 0) {
      setErro('Aula inválida.');
      setCarregando(false);
      return;
    }

    let ativo = true;

    fetchAula(aulasId)
      .then(async (carregada) => {
        if (!ativo) {
          return;
        }

        if (!carregada) {
          setErro('Aula não encontrada.');
          return;
        }

        setAula(carregada);
        const vinculos = await fetchEventoGestores(carregada.eventos_id);

        if (!ativo) {
          return;
        }

        if (!gestorDaModalidade(vinculos, user.id, carregada.esportes_id)) {
          router.replace({
            pathname: '/modalidades/[eventosId]/[esportesId]',
            params: {
              eventosId: String(carregada.eventos_id),
              esportesId: String(carregada.esportes_id),
              turmasId: String(carregada.turmas_id),
            },
          });
          return;
        }

        const [eventoCarregado, esportes, turmas, chamada] = await Promise.all([
          fetchEvento(carregada.eventos_id),
          fetchEsportes(carregada.eventos_id),
          fetchTurmas(carregada.eventos_id),
          fetchChamada(aulasId),
        ]);

        if (!ativo) {
          return;
        }

        setEvento(eventoCarregado);
        setModalidade(carregada.esporte || esportes.find((item) => item.id === carregada.esportes_id)?.esporte || '');
        setTurma(carregada.turma || turmas.find((item) => item.id === carregada.turmas_id)?.turma || '');
        setLinhas(chamada);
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
  }, [aulasId, ready, router, user]);

  const quando = aula ? formatarDataAula(aula) : '';

  async function alternar(item: ChamadaAluno) {
    const proximo = !item.alunoPresente;
    setOcupadoId(item.id);
    setErro(null);
    setLinhas((atual) => atual.map((linha) => (linha.id === item.id ? { ...linha, alunoPresente: proximo } : linha)));

    try {
      await marcarPresenca(item.id, proximo);
    } catch (caught) {
      setLinhas((atual) =>
        atual.map((linha) => (linha.id === item.id ? { ...linha, alunoPresente: item.alunoPresente } : linha)),
      );
      setErro(getSafeMessage(caught));
    } finally {
      setOcupadoId(null);
    }
  }

  async function exportar() {
    setGerandoPdf(true);
    setErro(null);

    try {
      await gerarChamadaPdf({
        modalidade,
        turma,
        quando,
        linhas: linhas.map((item) => ({ nome: item.alunoNome, presente: item.alunoPresente, quando })),
      });
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setGerandoPdf(false);
    }
  }

  function voltar() {
    if (!aula) {
      router.back();
      return;
    }

    router.push({
      pathname: '/modalidades/[eventosId]/[esportesId]',
      params: {
        eventosId: String(aula.eventos_id),
        esportesId: String(aula.esportes_id),
        turmasId: String(aula.turmas_id),
      },
    });
  }

  return (
    <View style={styles.screen}>
      <BarraProfessor logoUrl={evento?.logoUrl} eventosId={aula?.eventos_id || Number(params.eventosId) || 0} mostrarModalidades />
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.miolo}>
          <View style={styles.topo}>
            {!carregando && aula ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Gerar PDF"
                disabled={gerandoPdf || linhas.length === 0}
                style={({ pressed }) => [styles.pdf, pressed && styles.pdfPress, (gerandoPdf || linhas.length === 0) && styles.desabilitado]}
                onPress={exportar}
              >
                {gerandoPdf ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <>
                    <Ionicons name="document-text-outline" size={16} color={colors.primary} />
                    <Text style={styles.pdfTexto}>PDF</Text>
                  </>
                )}
              </Pressable>
            ) : (
              <View />
            )}
            <Pressable accessibilityRole="button" onPress={voltar}>
              <Text style={styles.voltar}>Voltar</Text>
            </Pressable>
          </View>
          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}
          {!carregando && aula ? (
            <>
              <View style={styles.selo}>
                <Text style={styles.seloTexto}>Lista de Presença</Text>
              </View>
              <Text style={styles.modalidade}>{modalidade}</Text>
              <Text style={styles.turma}>{turma}</Text>
              <Text style={styles.quando}>{quando} hs</Text>
              <View style={styles.tabela}>
                <Text style={styles.quantidade}>Quantidade de alunos : {linhas.length}</Text>
                {linhas.map((item) => (
                  <View key={item.id} style={styles.linha}>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: item.alunoPresente }}
                      accessibilityLabel={`${item.alunoPresente ? 'Desmarcar' : 'Marcar'} presença de ${item.alunoNome}`}
                      disabled={ocupadoId === item.id}
                      style={[styles.caixa, item.alunoPresente && styles.caixaMarcada]}
                      onPress={() => alternar(item)}
                    >
                      {item.alunoPresente ? <Ionicons name="checkmark" size={16} color={colors.primary} /> : null}
                    </Pressable>
                    <Text style={styles.aluno}>{item.alunoNome}</Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}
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
  page: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  miolo: {
    width: '100%',
    maxWidth: 640,
    alignItems: 'center',
    gap: 8,
  },
  voltar: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  topo: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pdf: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  pdfPress: {
    backgroundColor: colors.primarySoft,
  },
  pdfTexto: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  selo: {
    backgroundColor: AMARELO,
    borderRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginTop: 8,
  },
  seloTexto: {
    color: '#111111',
    fontSize: 18,
    fontWeight: '800',
  },
  modalidade: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  turma: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 16,
    textAlign: 'center',
  },
  quando: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  tabela: {
    width: '100%',
    marginTop: 8,
    backgroundColor: colors.surface,
  },
  quantidade: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    backgroundColor: '#F4F6FA',
    paddingVertical: 10,
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: LINHA,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  caixa: {
    width: 22,
    height: 22,
    borderWidth: 1,
    borderColor: '#94A3B8',
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  caixaMarcada: {
    borderColor: colors.primary,
  },
  aluno: {
    flex: 1,
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  erro: {
    color: colors.dangerText,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  desabilitado: {
    opacity: 0.55,
  },
});
