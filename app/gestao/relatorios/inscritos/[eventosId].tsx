import Feather from '@expo/vector-icons/Feather';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { ListaHorizontal } from '@/components/lista-horizontal';

import { IconeRelatorio } from '@/components/icone-relatorio';
import { ExcluirRegistroModal } from '@/components/relatorio-modais';
import { colors, fonts, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import { excluirInscrito, fetchEvento, fetchInscritos, fetchInscritosModalidades } from '@/services/matricula-service';
import type { Evento, Inscrito } from '@/types/matricula';

function normalizar(valor: string) {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function Caixa({
  marcado,
  onPress,
  label,
}: {
  marcado: boolean;
  onPress: () => void;
  label: string;
}) {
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

function Linha({
  item,
  podeExcluir,
  onExcluir,
  onAbrir,
}: {
  item: Inscrito;
  podeExcluir: boolean;
  onExcluir: (item: Inscrito) => void;
  onAbrir: (item: Inscrito) => void;
}) {
  return (
    <View style={styles.linha}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Consultar ${item.titular}`}
        style={styles.colTitular}
        onPress={() => {
          if (typeof onAbrir === 'function') {
            onAbrir(item);
          }
        }}
      >
        <Text style={[styles.celula, styles.nomeLink]} numberOfLines={1}>
          {item.titular}
        </Text>
      </Pressable>
      <Text style={[styles.celula, styles.colMatriculado]} numberOfLines={1}>
        {item.matriculado}
      </Text>
      <Text style={[styles.celula, styles.colCota]} numberOfLines={1}>
        {item.matricula}
      </Text>
      <Text style={[styles.celula, styles.colTelefone]} numberOfLines={1}>
        {item.telefone}
      </Text>
      <Text style={[styles.celula, styles.colNascimento]} numberOfLines={1}>
        {item.dataNascimento}
      </Text>
      <Text style={[styles.celula, styles.colDoenca]} numberOfLines={2}>
        {item.problemaSaudeDesc}
      </Text>
      <View style={styles.colLixo}>
        {podeExcluir ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Excluir ${item.matriculado}`}
            style={({ hovered }) => [styles.acao, hovered && styles.acaoPerigo]}
            onPress={() => onExcluir(item)}
          >
            <Feather name="trash-2" size={15} color={colors.danger} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export default function ListaInscritosScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const { user, ready } = useAuth();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [lista, setLista] = useState<Inscrito[]>([]);
  const [somenteSemModalidades, setSomenteSemModalidades] = useState(false);
  const [comModalidade, setComModalidade] = useState<Set<number>>(new Set());
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState<Inscrito | null>(null);
  const [salvando, setSalvando] = useState(false);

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
      const [eventoCarregado, inscritos, modalidades] = await Promise.all([
        fetchEvento(eventosId),
        fetchInscritos(eventosId),
        fetchInscritosModalidades(eventosId),
      ]);
      setEvento(eventoCarregado);
      setLista(inscritos);
      setComModalidade(new Set(modalidades.map((item) => item.inscritos_id)));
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
    const origem = somenteSemModalidades ? lista.filter((item) => !comModalidade.has(item.id)) : lista;
    const termo = normalizar(busca.trim());

    if (!termo) {
      return origem;
    }

    return origem.filter(
      (item) =>
        normalizar(item.titular).includes(termo) ||
        normalizar(item.matriculado).includes(termo) ||
        normalizar(item.matricula).includes(termo),
    );
  }, [busca, comModalidade, lista, somenteSemModalidades]);

  async function confirmarExclusao() {
    if (!excluindo || salvando) {
      return;
    }

    setSalvando(true);
    setErro(null);

    try {
      await excluirInscrito(excluindo);
      setLista((atual) => atual.filter((item) => item.id !== excluindo.id));
      setExcluindo(null);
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

      <View style={styles.page}>
        <View style={styles.card}>
          <View style={styles.topo}>
            <View style={styles.tituloLinha}>
              <IconeRelatorio cor={colors.primary} />
              <Text style={styles.titulo}>Lista de Titulares / Inscritos</Text>
            </View>
            <Text style={styles.total}>Total : {visiveis.length}</Text>
          </View>
          <View style={styles.buscaLinha}>
            <TextInput
              value={busca}
              onChangeText={setBusca}
              placeholder="Procurar por nome ou cota"
              placeholderTextColor={colors.placeholder}
              style={styles.busca}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Caixa
              marcado={somenteSemModalidades}
              onPress={() => setSomenteSemModalidades((atual) => !atual)}
              label="Inscritos sem modalidades"
            />
          </View>
          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}

          <ListaHorizontal>
            <View style={styles.tabela}>
              <FlatList
                data={carregando ? [] : visiveis}
                keyExtractor={(item) => String(item.id)}
                stickyHeaderIndices={[0]}
                ListHeaderComponent={
                  <View style={styles.cabeca}>
                    <Text style={[styles.cabecaTexto, styles.colTitular]}>Titular</Text>
                    <Text style={[styles.cabecaTexto, styles.colMatriculado]}>Inscrito</Text>
                    <Text style={[styles.cabecaTexto, styles.colCota]}>Cota</Text>
                    <Text style={[styles.cabecaTexto, styles.colTelefone]}>Telefone</Text>
                    <Text style={[styles.cabecaTexto, styles.colNascimento]}>Nascimento</Text>
                    <Text style={[styles.cabecaTexto, styles.colDoenca]}>Doença</Text>
                    <View style={styles.colLixo} />
                  </View>
                }
                renderItem={({ item }) => (
                  <Linha
                    item={item}
                    podeExcluir={!comModalidade.has(item.id)}
                    onExcluir={setExcluindo}
                    onAbrir={(inscrito) =>
                      router.push({
                        pathname: '/evento/[eventosId]',
                        params: {
                          eventosId: String(eventosId),
                          consulta: '1',
                          matricula: inscrito.matricula,
                          socioAtleta: inscrito.socioAtleta ? '1' : '0',
                        },
                      })
                    }
                  />
                )}
                style={styles.lista}
                initialNumToRender={24}
                maxToRenderPerBatch={40}
                windowSize={9}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={
                  carregando ? null : (
                    <Text style={styles.vazio}>
                      {somenteSemModalidades ? 'Nenhum inscrito sem modalidades.' : 'Nenhum inscrito encontrado.'}
                    </Text>
                  )
                }
              />
            </View>
          </ListaHorizontal>
        </View>
      </View>
      <ExcluirRegistroModal
        aberto={excluindo != null}
        mensagem={excluindo ? `Excluir o inscrito ${excluindo.matriculado}?` : ''}
        erro={erro}
        salvando={salvando}
        onClose={() => {
          if (!salvando) {
            setExcluindo(null);
            setErro(null);
          }
        }}
        onConfirm={() => void confirmarExclusao()}
      />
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
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  card: {
    flex: 1,
    width: '100%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 20,
    gap: 14,
  },
  topo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  tituloLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 10,
  },
  titulo: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  total: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  buscaLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    flexWrap: 'wrap',
  },
  busca: {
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
  check: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  checkLabel: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  tabelaScroll: {
    flex: 1,
    alignSelf: 'stretch',
    minWidth: 0,
  },
  tabela: {
    flex: 1,
    width: '100%',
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
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  lista: {
    flex: 1,
  },
  linha: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E8C56B',
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    minHeight: 40,
  },
  celula: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 14,
  },
  nomeLink: {
    color: colors.primary,
    fontWeight: '700',
  },
  colTitular: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  colMatriculado: {
    flex: 1.1,
    minWidth: 0,
    paddingRight: 8,
  },
  colCota: {
    flexGrow: 0.6,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  colTelefone: {
    flexGrow: 0.9,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  colNascimento: {
    flexGrow: 0.7,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  colDoenca: {
    flexGrow: 0.8,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  colLixo: {
    width: 44,
    flexShrink: 0,
    alignItems: 'center',
  },
  acao: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  acaoPerigo: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.danger,
  },
  vazio: {
    fontFamily: fonts.sans,
    color: colors.textMuted,
    textAlign: 'center',
    padding: 16,
  },
  erro: {
    color: colors.dangerText,
    textAlign: 'center',
  },
});
