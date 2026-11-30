import Ionicons from '@expo/vector-icons/Ionicons';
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
  useWindowDimensions,
  View,
} from 'react-native';

import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { ListaHorizontal } from '@/components/lista-horizontal';
import { MapaFrequenciaModal } from '@/components/mapa-frequencia-modal';
import { fonts } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import { buscarMapaFrequencia, fetchEvento } from '@/services/matricula-service';
import type { Evento, MapaFrequencia, PresencaMapa } from '@/types/matricula';
import { gerarMapaFrequenciaPdf } from '@/utils/gerar-mapa-frequencia-pdf';
import { normalizar } from '@/utils/relatorio-data';

function medidasGrade(quantidade: number) {
  const nome = 300;
  const coluna = quantidade > 0 ? 70 : 0;

  return {
    total: nome + Math.max(quantidade, 0) * coluna,
    nome,
    coluna,
    fonteData: 11,
    paddingColuna: 4,
    fonteNome: 14,
  };
}

const CORES = {
  fundo: '#FFFFFF',
  navy: '#1B2B4B',
  azul: '#2456A8',
  presente: '#22A06B',
  falta: '#111111',
  justificada: '#F5C400',
  borda: '#C5C5C5',
  linha: '#F9B233',
  cabeca: '#F4F6FA',
  destaque: '#E89520',
  erro: '#D64545',
  mudo: '#5C6475',
};

function inicioDoDia(iso: string) {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (!match) {
    return null;
  }

  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime();
}

function legenda(valor: PresencaMapa) {
  if (valor === 1) {
    return 'Presente';
  }

  if (valor === 2) {
    return 'Falta justificada';
  }

  if (valor === 3) {
    return 'Falta';
  }

  return 'Sem Lista de Presença';
}

function CelulaData({ data, hora, fonte }: { data: string; hora: string; fonte: number }) {
  return (
    <View style={styles.caixaData} accessibilityRole="text" accessibilityLabel={`${data} ${hora}`}>
      <Text style={[styles.dataTexto, { fontSize: fonte }]} numberOfLines={1}>
        {data}
      </Text>
      <Text style={[styles.horaTexto, { fontSize: Math.max(fonte - 1, 7) }]} numberOfLines={1}>
        {hora}
      </Text>
    </View>
  );
}

function CelulaStatus({ valor }: { valor: PresencaMapa }) {
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={legenda(valor)}
      style={[
        styles.caixa,
        valor === 1 && styles.presente,
        valor === 2 && styles.justificada,
        valor === 3 && styles.falta,
      ]}
    />
  );
}

function ItemLegenda({ valor, label }: { valor: PresencaMapa; label: string }) {
  return (
    <View style={styles.legendaItem}>
      <View style={styles.legendaAmostra}>
        <CelulaStatus valor={valor} />
      </View>
      <Text style={styles.legendaTexto}>{label}</Text>
    </View>
  );
}

export default function MapaFrequenciaScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    eventosId: string;
    turmaId?: string;
    dataInicio?: string;
    modalidade?: string;
    turma?: string;
  }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const turmaId = Number(Array.isArray(params.turmaId) ? params.turmaId[0] : params.turmaId);
  const dataIso = Array.isArray(params.dataInicio) ? params.dataInicio[0] : params.dataInicio || '';
  const modalidade = Array.isArray(params.modalidade) ? params.modalidade[0] : params.modalidade || '';
  const turma = Array.isArray(params.turma) ? params.turma[0] : params.turma || '';
  const { user, ready } = useAuth();
  const { width: larguraTela } = useWindowDimensions();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [mapa, setMapa] = useState<MapaFrequencia | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState('');
  const [consultaAberta, setConsultaAberta] = useState(false);
  const [geracao, setGeracao] = useState(0);
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [erroPdf, setErroPdf] = useState<string | null>(null);

  useEffect(() => {
    if (ready && !user) {
      router.replace('/login');
    }
  }, [ready, router, user]);

  useEffect(() => {
    if (!Number.isFinite(eventosId) || eventosId <= 0) {
      return;
    }

    let ativo = true;
    fetchEvento(eventosId)
      .then((carregado) => {
        if (ativo) {
          setEvento(carregado);
        }
      })
      .catch(() => undefined);

    return () => {
      ativo = false;
    };
  }, [eventosId]);

  useEffect(() => {
    const dataInicio = inicioDoDia(dataIso);

    if (!Number.isFinite(turmaId) || turmaId <= 0 || dataInicio == null) {
      setErro('Abra o mapa pela Gestão e informe a modalidade, a turma e a data.');
      setCarregando(false);
      return;
    }

    let ativo = true;
    setCarregando(true);
    setErro(null);
    setMapa(null);

    buscarMapaFrequencia(turmaId, dataInicio)
      .then((carregado) => {
        if (ativo) {
          setMapa(carregado);
        }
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
  }, [dataIso, geracao, turmaId]);

  const visiveis = useMemo(() => {
    if (!mapa) {
      return [];
    }

    const termo = normalizar(filtro.trim());

    if (!termo) {
      return mapa.alunos;
    }

    return mapa.alunos.filter((aluno) => normalizar(aluno.nome).includes(termo));
  }, [filtro, mapa]);

  const quantidadeColunas = mapa?.colunas.length ?? 0;
  const medidas = medidasGrade(quantidadeColunas);
  const larguraMiolo = larguraTela;

  function gerarPdf() {
    if (!mapa || gerandoPdf) {
      return;
    }

    setGerandoPdf(true);
    setErroPdf(null);
    void gerarMapaFrequenciaPdf({
      evento: evento?.evento ?? '',
      modalidade,
      turma,
      mapa: { ...mapa, alunos: visiveis },
    })
      .catch((caught) => setErroPdf(getSafeMessage(caught)))
      .finally(() => setGerandoPdf(false));
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.miolo, { maxWidth: larguraMiolo }]}>
      <View style={styles.header}>
        <View style={styles.headerLado}>
          <Pressable accessibilityRole="link" accessibilityLabel="Ir para a página inicial" onPress={() => router.push('/')}>
            {evento?.logoUrl ? (
              <Image source={{ uri: evento.logoUrl }} style={styles.logo} resizeMode="contain" />
            ) : (
              <View style={styles.logo} />
            )}
          </Pressable>
        </View>
        <Text style={styles.headerTitulo}>Mapa de Frequência</Text>
        <View style={styles.headerLadoDireito}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/gestao/[eventosId]', params: { eventosId: String(eventosId) } })}
          >
            <Text style={styles.voltar}>Gestão</Text>
          </Pressable>
          <CabecalhoUsuario
            empurrar={false}
            onVoltar={() => router.push({ pathname: '/gestao/[eventosId]', params: { eventosId: String(eventosId) } })}
          />
        </View>
      </View>

      <ScrollView style={styles.rolagem} contentContainerStyle={styles.page} showsHorizontalScrollIndicator={false}>
        {carregando ? (
          <View style={styles.centro}>
            <ActivityIndicator size="large" color={CORES.azul} />
            <Text style={styles.mensagem}>Gerando o mapa...</Text>
          </View>
        ) : null}
        {erro ? <Text style={styles.erro}>{erro}</Text> : null}

        {mapa && !carregando ? (
          <>
            <View style={styles.resumo}>
              <View style={styles.selos}>
                <Text style={styles.selo}>Mapa de Frequência</Text>
                {modalidade ? <Text style={styles.selo}>{modalidade}</Text> : null}
              </View>
              {turma ? <Text style={styles.meta}>Turma: {turma}</Text> : null}
              <Text style={styles.meta}>Total de alunos: {mapa.alunos.length}</Text>
              {filtro.trim() ? <Text style={styles.meta}>Exibindo: {visiveis.length}</Text> : null}
            </View>

            <TextInput
              value={filtro}
              onChangeText={setFiltro}
              placeholder="Filtrar por nome..."
              placeholderTextColor={CORES.mudo}
              style={styles.filtro}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <View style={styles.acoes}>
              <Pressable accessibilityRole="button" onPress={() => setConsultaAberta(true)}>
                <Text style={styles.novaConsulta}>Nova consulta</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Gerar PDF"
                disabled={gerandoPdf || visiveis.length === 0}
                style={({ pressed }) => [
                  styles.pdf,
                  pressed && styles.pdfPress,
                  (gerandoPdf || visiveis.length === 0) && styles.desabilitado,
                ]}
                onPress={gerarPdf}
              >
                {gerandoPdf ? (
                  <ActivityIndicator size="small" color={CORES.azul} />
                ) : (
                  <>
                    <Ionicons name="document-text-outline" size={18} color={CORES.azul} />
                    <Text style={styles.pdfTexto}>PDF</Text>
                  </>
                )}
              </Pressable>
            </View>
            {erroPdf ? <Text style={styles.erro}>{erroPdf}</Text> : null}

            <View style={styles.legenda}>
              <ItemLegenda valor={1} label="Presente" />
              <ItemLegenda valor={2} label="Falta justificada" />
              <ItemLegenda valor={3} label="Falta" />
              <ItemLegenda valor={0} label="Sem Lista de Presença" />
            </View>

            {mapa.colunas.length === 0 ? (
              <Text style={styles.mensagem}>Nenhuma aula encontrada a partir dessa data.</Text>
            ) : null}
            {mapa.alunos.length === 0 ? <Text style={styles.mensagem}>Nenhum aluno encontrado.</Text> : null}

            {mapa.colunas.length > 0 && visiveis.length > 0 ? (
              <ListaHorizontal larguraMinima={medidas.total} preencher={false}>
                  <View style={[styles.tabela, { width: medidas.total }]}>
                    <View style={styles.cabeca}>
                      <View style={[styles.nomeCabeca, { width: medidas.nome }]}>
                        <Text style={[styles.cabecaTexto, { fontSize: medidas.fonteNome }]}>Nome</Text>
                      </View>
                      {mapa.colunas.map((coluna) => (
                        <View key={coluna.aulaId} style={[styles.coluna, { width: medidas.coluna, paddingHorizontal: medidas.paddingColuna }]}>
                          <CelulaData data={coluna.rotulo} hora={coluna.hora} fonte={medidas.fonteData} />
                        </View>
                      ))}
                    </View>
                    {visiveis.map((aluno) => (
                      <View key={aluno.id} style={styles.linha}>
                        <View style={[styles.nomeCelula, { width: medidas.nome }]}>
                          <Text style={[styles.nomeTexto, { fontSize: medidas.fonteNome }]}>{aluno.nome}</Text>
                        </View>
                        {aluno.presencas.map((valor, indice) => (
                          <View
                            key={`${aluno.id}-${mapa.colunas[indice]?.aulaId ?? indice}`}
                            style={[styles.coluna, { width: medidas.coluna, paddingHorizontal: medidas.paddingColuna }]}
                          >
                            <CelulaStatus valor={valor} />
                          </View>
                        ))}
                      </View>
                    ))}
                  </View>
              </ListaHorizontal>
            ) : null}
          </>
        ) : null}
      </ScrollView>
      </View>

      <MapaFrequenciaModal
        visible={consultaAberta}
        eventosId={eventosId}
        onClose={() => setConsultaAberta(false)}
        onConfirm={(escolha) => {
          setConsultaAberta(false);
          setFiltro('');
          const mesmaConsulta =
            escolha.turmaId === turmaId &&
            escolha.dataInicio === dataIso &&
            escolha.modalidade === modalidade &&
            escolha.turma === turma;

          if (mesmaConsulta) {
            setGeracao((valor) => valor + 1);
            return;
          }

          router.replace({
            pathname: '/gestao/relatorios/frequencia/[eventosId]',
            params: {
              eventosId: String(eventosId),
              turmaId: String(escolha.turmaId),
              dataInicio: escolha.dataInicio,
              modalidade: escolha.modalidade,
              turma: escolha.turma,
            },
          });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: CORES.fundo,
    alignItems: 'center',
  },
  miolo: {
    flex: 1,
    width: '100%',
    maxWidth: '100%',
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
    justifyContent: 'space-between',
    gap: 12,
  },
  logo: {
    width: 44,
    height: 44,
  },
  headerLado: {
    width: 88,
  },
  headerLadoDireito: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  headerTitulo: {
    flex: 1,
    fontFamily: fonts.sans,
    color: CORES.navy,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  voltar: {
    color: CORES.azul,
    fontSize: 16,
    fontWeight: '700',
  },
  rolagem: {
    flex: 1,
    alignSelf: 'stretch',
  },
  page: {
    alignSelf: 'stretch',
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 12,
  },
  centro: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 12,
  },
  resumo: {
    alignItems: 'center',
    paddingTop: 16,
    gap: 8,
  },
  selos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  selo: {
    fontFamily: fonts.sans,
    backgroundColor: CORES.destaque,
    color: CORES.navy,
    fontSize: 15,
    fontWeight: '700',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    overflow: 'hidden',
  },
  meta: {
    fontFamily: fonts.sans,
    color: CORES.navy,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  filtro: {
    fontFamily: fonts.sans,
    borderWidth: 1,
    borderColor: '#D9D9D9',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: CORES.navy,
    backgroundColor: CORES.fundo,
  },
  acoes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  novaConsulta: {
    fontFamily: fonts.sans,
    color: CORES.azul,
    fontSize: 14,
    fontWeight: '700',
    textDecorationLine: 'underline',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  pdf: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: CORES.azul,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: CORES.fundo,
  },
  pdfPress: {
    opacity: 0.85,
  },
  pdfTexto: {
    fontFamily: fonts.sans,
    color: CORES.azul,
    fontSize: 14,
    fontWeight: '700',
  },
  desabilitado: {
    opacity: 0.6,
  },
  legenda: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 16,
    paddingVertical: 4,
  },
  legendaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendaAmostra: {
    width: 52,
  },
  legendaTexto: {
    fontFamily: fonts.sans,
    color: CORES.navy,
    fontSize: 13,
    fontWeight: '600',
  },
  grade: {
    alignSelf: 'stretch',
    alignItems: 'center',
    overflow: 'hidden',
  },
  tabela: {
    alignSelf: 'center',
    maxWidth: '100%',
  },
  cabeca: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: CORES.cabeca,
    borderTopWidth: 1,
    borderTopColor: CORES.linha,
    borderBottomWidth: 1,
    borderBottomColor: CORES.linha,
  },
  nomeCabeca: {
    paddingLeft: 10,
    paddingRight: 4,
    paddingVertical: 10,
    justifyContent: 'center',
    backgroundColor: CORES.cabeca,
    flexShrink: 0,
    overflow: 'hidden',
  },
  cabecaTexto: {
    fontFamily: fonts.sans,
    color: CORES.navy,
    fontSize: 14,
    fontWeight: '700',
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    borderBottomWidth: 1,
    borderBottomColor: CORES.linha,
    backgroundColor: CORES.fundo,
  },
  nomeCelula: {
    paddingLeft: 10,
    paddingRight: 4,
    paddingVertical: 10,
    justifyContent: 'center',
    flexShrink: 0,
    overflow: 'hidden',
  },
  nomeTexto: {
    fontFamily: fonts.sans,
    color: CORES.navy,
    fontSize: 14,
    fontWeight: '700',
  },
  coluna: {
    paddingVertical: 8,
    alignItems: 'stretch',
    justifyContent: 'center',
    flexShrink: 0,
    minWidth: 0,
  },
  caixa: {
    width: '100%',
    height: 28,
    borderWidth: 1,
    borderColor: CORES.borda,
    borderRadius: 4,
    backgroundColor: CORES.fundo,
  },
  caixaData: {
    width: '100%',
    minHeight: 36,
    borderWidth: 1,
    borderColor: CORES.borda,
    borderRadius: 4,
    backgroundColor: CORES.fundo,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    paddingHorizontal: 0,
    overflow: 'hidden',
  },
  dataTexto: {
    fontFamily: fonts.sans,
    color: CORES.navy,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  horaTexto: {
    fontFamily: fonts.sans,
    color: CORES.navy,
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  presente: {
    backgroundColor: CORES.presente,
    borderColor: CORES.presente,
  },
  justificada: {
    backgroundColor: CORES.justificada,
    borderColor: CORES.justificada,
  },
  falta: {
    backgroundColor: CORES.falta,
    borderColor: CORES.falta,
  },
  mensagem: {
    fontFamily: fonts.sans,
    color: CORES.navy,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    paddingVertical: 12,
  },
  erro: {
    color: CORES.erro,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
});
