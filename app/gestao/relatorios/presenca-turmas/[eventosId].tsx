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
  useWindowDimensions,
  View,
} from 'react-native';
import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { ListaHorizontal } from '@/components/lista-horizontal';

import { DateField } from '@/components/date-field';
import { Dropdown } from '@/components/dropdown';
import { hojeIso, primeiroDiaDoMes } from '@/components/resumo-presenca-modal';
import { fonts } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import { buscarResumoPresenca, fetchEvento } from '@/services/matricula-service';
import type { Evento, ResumoPresencaTurma } from '@/types/matricula';
import { gerarResumoPresencaPdf } from '@/utils/gerar-resumo-presenca-pdf';

const CORES = {
  fundo: '#FFFFFF',
  navy: '#1B2B4B',
  azul: '#2456A8',
  linha: '#F9B233',
  cabeca: '#F4F6FA',
  destaque: '#E89520',
  erro: '#D64545',
};
const FLEX_MODALIDADE = 1.4;
const FLEX_TURMA = 4;
const FLEX_NUMERO = 0.9;
const FLEX_INDICE = 1;
const FLEX_TOTAL = FLEX_MODALIDADE + FLEX_TURMA + FLEX_NUMERO * 5 + FLEX_INDICE;
const LARGURA_MINIMA = 980;
const LARGURA_FIXA = 12;

function larguraColunaModalidade(larguraTabela: number) {
  const flexEspaco = Math.max(0, larguraTabela - LARGURA_FIXA);
  return Math.round((flexEspaco * FLEX_MODALIDADE) / FLEX_TOTAL);
}

function inicioDoDia(iso: string) {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (!match) {
    return null;
  }

  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime();
}

function fimDoDia(iso: string) {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (!match) {
    return null;
  }

  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 23, 59, 59, 999).getTime();
}

function indicePresenca(presentes: number, lista: number) {
  if (lista <= 0) {
    return '0';
  }

  return String(Math.round((presentes / lista) * 100));
}

function formatarMilhar(valor: number) {
  const inteiro = String(Math.trunc(Math.abs(valor)));
  const comPonto = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return valor < 0 ? `-${comPonto}` : comPonto;
}

function maisLargo(textos: string[]) {
  return textos.reduce((melhor, texto) => {
    const atual = contarNumero(texto);
    const previo = contarNumero(melhor);

    if (atual.digitos > previo.digitos || (atual.digitos === previo.digitos && atual.pontos > previo.pontos)) {
      return texto;
    }

    return melhor;
  }, '0');
}

function contarNumero(texto: string) {
  let digitos = 0;
  let pontos = 0;

  for (const char of texto) {
    if (char === '.') {
      pontos += 1;
    } else {
      digitos += 1;
    }
  }

  return { digitos, pontos };
}

function Coluna({
  texto,
  flex,
  centro,
  cabeca,
  negrito,
}: {
  texto: string;
  flex: number;
  centro?: boolean;
  cabeca?: boolean;
  negrito?: boolean;
}) {
  return (
    <View style={[styles.coluna, { flexGrow: flex }, centro ? styles.colunaCentro : null]}>
      <Text
        style={[
          cabeca ? styles.cabecaTexto : styles.celula,
          centro ? styles.textoCentro : styles.textoEsquerda,
          negrito && styles.negrito,
        ]}
      >
        {texto}
      </Text>
    </View>
  );
}

function ColunaNumero({ texto, flex, medida }: { texto: string; flex: number; medida: string }) {
  return (
    <View style={[styles.coluna, { flexGrow: flex }, styles.colunaCentro]}>
      <View>
        <Text accessible={false} importantForAccessibility="no" style={[styles.celula, styles.numero, styles.numeroMedida]}>
          {medida}
        </Text>
        <View style={styles.numeroValor}>
          <Text style={[styles.celula, styles.numero]}>{texto}</Text>
        </View>
      </View>
    </View>
  );
}

export default function PresencaTurmasScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    eventosId: string;
    dataInicial?: string;
    dataFinal?: string;
  }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const dataInicial = Array.isArray(params.dataInicial) ? params.dataInicial[0] : params.dataInicial || primeiroDiaDoMes();
  const dataFinal = Array.isArray(params.dataFinal) ? params.dataFinal[0] : params.dataFinal || hojeIso();
  const { user, ready } = useAuth();
  const { width } = useWindowDimensions();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [lista, setLista] = useState<ResumoPresencaTurma[]>([]);
  const [modalidadeId, setModalidadeId] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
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
    const inicio = inicioDoDia(dataInicial);
    const fim = fimDoDia(dataFinal);

    if (!Number.isFinite(eventosId) || eventosId <= 0 || inicio == null || fim == null) {
      setErro('Informe a data inicial e a data final.');
      setCarregando(false);
      return;
    }

    if (inicio > fim) {
      setErro('A data inicial não pode ser depois da data final.');
      setCarregando(false);
      return;
    }

    let ativo = true;
    setCarregando(true);
    setErro(null);

    buscarResumoPresenca(eventosId, inicio, fim)
      .then((carregado) => {
        if (ativo) {
          setLista(carregado);
        }
      })
      .catch((caught) => {
        if (ativo) {
          setLista([]);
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
  }, [dataFinal, dataInicial, eventosId]);

  const modalidades = useMemo(() => {
    const mapa = new Map<number, string>();

    lista.forEach((item) => {
      if (item.esportes_id && item.modalidade) {
        mapa.set(item.esportes_id, item.modalidade);
      }
    });

    return [...mapa.entries()]
      .map(([id, nome]) => ({ value: String(id), label: nome }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  }, [lista]);

  const visiveis = useMemo(() => {
    const modalidade = Number(modalidadeId);

    return lista.filter((item) => !modalidade || item.esportes_id === modalidade);
  }, [lista, modalidadeId]);

  const totalAlunos = visiveis.reduce((soma, item) => soma + item.alunos, 0);
  const totalPresentes = visiveis.reduce((soma, item) => soma + item.presentes, 0);
  const modalidadeSelecionada = modalidades.find((item) => item.value === modalidadeId)?.label ?? '';

  function gerarPdf() {
    if (gerandoPdf || visiveis.length === 0) {
      return;
    }

    setGerandoPdf(true);
    setErroPdf(null);
    void gerarResumoPresencaPdf({
      evento: evento?.evento ?? '',
      dataInicial,
      dataFinal,
      modalidade: modalidadeSelecionada,
      turma: '',
      linhas: visiveis,
      totalAlunos,
      totalPresentes,
    })
      .catch((caught) => setErroPdf(getSafeMessage(caught)))
      .finally(() => setGerandoPdf(false));
  }

  function alterarPeriodo(inicio: string, fim: string) {
    setModalidadeId('');
    router.replace({
      pathname: '/gestao/relatorios/presenca-turmas/[eventosId]',
      params: {
        eventosId: String(eventosId),
        dataInicial: inicio,
        dataFinal: fim,
      },
    });
  }

  const ocultarModalidade = Boolean(modalidadeId);
  const rolando = width < LARGURA_MINIMA;
  const larguraTabela = rolando ? LARGURA_MINIMA : Math.max(280, width - 32);
  const colunaModalidade = ocultarModalidade ? larguraColunaModalidade(larguraTabela) : 0;
  const larguraMinima = colunaModalidade > 0 ? Math.max(280, larguraTabela - colunaModalidade) : LARGURA_MINIMA;
  const maxWidthTabela = colunaModalidade > 0 && !rolando ? Math.max(320, width - 32 - colunaModalidade) : undefined;

  const numeros = visiveis.map((item) => [
    formatarMilhar(item.alunos),
    formatarMilhar(item.aulas),
    formatarMilhar(item.listaPresenca),
    formatarMilhar(item.presentes),
    formatarMilhar(item.faltasJustificadas),
    indicePresenca(item.presentes, item.listaPresenca),
  ]);
  const medidasNumero = numeros[0]?.map((_, coluna) => maisLargo(numeros.map((linha) => linha[coluna]))) ?? [];
  const flexNumero = [FLEX_NUMERO, FLEX_NUMERO, FLEX_NUMERO, FLEX_NUMERO, FLEX_NUMERO, FLEX_INDICE];

  const tabela = (
    <View style={[styles.tabela, maxWidthTabela != null && { width: maxWidthTabela, alignSelf: 'center' }]}>
      <View style={styles.cabeca}>
        {ocultarModalidade ? null : <Coluna texto="Modalidade" flex={FLEX_MODALIDADE} cabeca />}
        <Coluna texto="Turma" flex={FLEX_TURMA} cabeca />
        <Coluna texto={'Alunos\nTurma'} flex={FLEX_NUMERO} centro cabeca />
        <Coluna texto={'Aulas\nPeríodo'} flex={FLEX_NUMERO} centro cabeca />
        <Coluna texto={'Lista\nPresença'} flex={FLEX_NUMERO} centro cabeca />
        <Coluna texto={'Total\nPresente'} flex={FLEX_NUMERO} centro cabeca />
        <Coluna texto={'Faltas\nJustif'} flex={FLEX_NUMERO} centro cabeca />
        <Coluna texto={'Índice %\nPresença'} flex={FLEX_INDICE} centro cabeca />
      </View>
      {visiveis.map((item, indice) => (
        <View key={item.id} style={styles.linha}>
          {ocultarModalidade ? null : <Coluna texto={item.modalidade} flex={FLEX_MODALIDADE} />}
          <Coluna texto={item.turma} flex={FLEX_TURMA} />
          {numeros[indice].map((texto, coluna) => (
            <ColunaNumero key={coluna} texto={texto} flex={flexNumero[coluna]} medida={medidasNumero[coluna]} />
          ))}
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="link" accessibilityLabel="Ir para a página inicial" onPress={() => router.push('/')}>
          {evento?.logoUrl ? <Image source={{ uri: evento.logoUrl }} style={styles.logo} resizeMode="contain" /> : <View style={styles.logo} />}
        </Pressable>
        <View style={styles.headerEspaco} />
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
        <View style={styles.miolo}>
          <Text style={styles.selo}>Presença por turmas</Text>

          <View style={styles.datas}>
            <View style={styles.campo}>
              <Text style={styles.rotulo}>A partir de</Text>
              <DateField label="A partir de" value={dataInicial} onChange={(valor) => alterarPeriodo(valor, dataFinal)} />
            </View>
            <View style={styles.campo}>
              <Text style={styles.rotulo}>Até a data</Text>
              <DateField label="Até a data" value={dataFinal} onChange={(valor) => alterarPeriodo(dataInicial, valor)} />
            </View>
          </View>

          <View style={styles.filtros}>
            <View style={styles.filtro}>
              <Dropdown
                value={modalidadeId}
                placeholder="Selecione a modalidade"
                options={modalidades}
                onChange={setModalidadeId}
              />
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Gerar PDF"
            disabled={gerandoPdf || carregando || visiveis.length === 0}
            style={({ pressed }) => [
              styles.pdf,
              pressed && styles.pdfPress,
              (gerandoPdf || carregando || visiveis.length === 0) && styles.desabilitado,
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
          {erroPdf ? <Text style={styles.erro}>{erroPdf}</Text> : null}

          {carregando ? (
            <View style={styles.centro}>
              <ActivityIndicator size="large" color={CORES.azul} />
              <Text style={styles.mensagem}>Gerando o relatório...</Text>
            </View>
          ) : null}
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}

          {!carregando && !erro ? (
            <>
              <View style={styles.totais}>
                <Text style={styles.total}>Total de alunos : {formatarMilhar(totalAlunos)}</Text>
                <Text style={styles.total}>Total Presentes : {formatarMilhar(totalPresentes)}</Text>
              </View>
              {visiveis.length === 0 ? <Text style={styles.mensagem}>Nenhuma turma encontrada.</Text> : null}
              {visiveis.length > 0 ? (
                <ListaHorizontal larguraMinima={larguraMinima} preencher={false}>
                  {tabela}
                </ListaHorizontal>
              ) : null}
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
    backgroundColor: CORES.fundo,
  },
  header: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 2,
    borderBottomColor: '#E89520',
    paddingHorizontal: 8,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logo: {
    width: 44,
    height: 44,
  },
  headerEspaco: {
    flex: 1,
  },
  voltar: {
    color: CORES.azul,
    fontSize: 16,
    fontWeight: '700',
  },
  page: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  miolo: {
    width: '100%',
    alignItems: 'center',
    gap: 16,
    paddingTop: 20,
  },
  selo: {
    fontFamily: fonts.sans,
    backgroundColor: CORES.destaque,
    color: CORES.navy,
    fontSize: 15,
    fontWeight: '800',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    overflow: 'hidden',
  },
  datas: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 28,
  },
  campo: {
    alignItems: 'center',
    gap: 6,
  },
  rotulo: {
    fontFamily: fonts.sans,
    color: CORES.navy,
    fontSize: 16,
    fontWeight: '800',
  },
  filtros: {
    width: '100%',
    maxWidth: 760,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
  },
  filtro: {
    flexGrow: 1,
    flexBasis: 280,
    maxWidth: 360,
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
  totais: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-around',
    flexWrap: 'wrap',
    gap: 12,
  },
  total: {
    fontFamily: fonts.sans,
    color: CORES.navy,
    fontSize: 18,
    fontWeight: '800',
  },
  rolagem: {
    width: '100%',
    alignSelf: 'stretch',
  },
  tabela: {
    width: '100%',
    alignSelf: 'stretch',
  },
  tabelaPhone: {
    width: 980,
  },
  cabeca: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: CORES.cabeca,
    borderTopWidth: 1,
    borderTopColor: CORES.linha,
    borderBottomWidth: 1,
    borderBottomColor: CORES.linha,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  cabecaTexto: {
    fontFamily: fonts.sans,
    color: CORES.navy,
    fontSize: 13,
    fontWeight: '800',
  },
  coluna: {
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    justifyContent: 'center',
  },
  colunaCentro: {
    alignItems: 'center',
  },
  textoCentro: {
    width: '100%',
    textAlign: 'center',
  },
  textoEsquerda: {
    width: '100%',
    textAlign: 'left',
  },
  numero: {
    fontVariant: ['tabular-nums'],
  },
  numeroMedida: {
    opacity: 0,
  },
  numeroValor: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    alignItems: 'flex-end',
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 42,
    borderBottomWidth: 1,
    borderBottomColor: CORES.linha,
    backgroundColor: CORES.fundo,
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  celula: {
    fontFamily: fonts.sans,
    color: CORES.navy,
    fontSize: 14,
    fontWeight: '600',
    paddingHorizontal: 4,
  },
  negrito: {
    fontWeight: '800',
  },
  centro: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 24,
  },
  mensagem: {
    fontFamily: fonts.sans,
    color: CORES.navy,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  erro: {
    color: CORES.erro,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
});
