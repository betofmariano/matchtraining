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

import { Dropdown } from '@/components/dropdown';
import { IconeRelatorio } from '@/components/icone-relatorio';
import { colors, fonts, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import { fetchAtestadosAprovados, fetchEvento } from '@/services/matricula-service';
import type { AtestadoAprovado, Evento } from '@/types/matricula';
import { normalizar } from '@/utils/relatorio-data';

function formatarDia(valor: string) {
  const match = valor.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (!match) {
    return valor;
  }

  return `${match[3]}/${match[2]}/${match[1].slice(2)}`;
}

function Cabeca({ desktop }: { desktop: boolean }) {
  return (
    <View style={styles.cabeca}>
      <Text style={[styles.cabecaTexto, desktop ? styles.dNome : styles.colNome]}>Nome</Text>
      <Text style={[styles.cabecaTexto, desktop ? styles.dEsporte : styles.colEsporte]}>Modalidade</Text>
      <Text style={[styles.cabecaTexto, desktop ? styles.dTurma : styles.colTurma]}>Turma</Text>
      <Text style={[styles.cabecaTexto, desktop ? styles.dMotivo : styles.colMotivo]}>Motivo</Text>
      <Text style={[styles.cabecaTexto, desktop ? styles.dData : styles.colData]}>Início</Text>
      <Text style={[styles.cabecaTexto, desktop ? styles.dData : styles.colData]}>Final</Text>
    </View>
  );
}

function Linha({ item, desktop }: { item: AtestadoAprovado; desktop: boolean }) {
  return (
    <View style={styles.linha}>
      <Text style={[styles.celula, desktop ? styles.dNome : styles.colNome]}>{item.nome}</Text>
      <Text style={[styles.celula, desktop ? styles.dEsporte : styles.colEsporte]}>{item.esporte}</Text>
      <Text style={[styles.celula, desktop ? styles.dTurma : styles.colTurma]}>{item.turma}</Text>
      <Text style={[styles.celula, desktop ? styles.dMotivo : styles.colMotivo]}>{item.motivo}</Text>
      <Text style={[styles.celula, desktop ? styles.dData : styles.colData]}>{formatarDia(item.inicio)}</Text>
      <Text style={[styles.celula, desktop ? styles.dData : styles.colData]}>{formatarDia(item.final)}</Text>
    </View>
  );
}

export default function ListaAtestadosAprovadosScreen() {
  const router = useRouter();
  const desktop = true;
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const { user, ready } = useAuth();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [lista, setLista] = useState<AtestadoAprovado[]>([]);
  const [turma, setTurma] = useState('');
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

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
      const [eventoCarregado, atestados] = await Promise.all([
        fetchEvento(eventosId),
        fetchAtestadosAprovados(eventosId),
      ]);
      setEvento(eventoCarregado);
      setLista(atestados);
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setCarregando(false);
    }
  }, [eventosId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const turmas = useMemo(() => {
    const nomes = new Set(lista.map((item) => item.turma).filter(Boolean));
    return [...nomes].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [lista]);

  const visiveis = useMemo(() => {
    const termo = normalizar(busca.trim());

    return lista.filter((item) => {
      if (turma && item.turma !== turma) {
        return false;
      }

      if (!termo) {
        return true;
      }

      return normalizar(item.nome).includes(termo);
    });
  }, [busca, lista, turma]);

  const listaDados = (
    <FlatList
      data={carregando ? [] : visiveis}
      keyExtractor={(item) => String(item.id)}
      ListHeaderComponent={<Cabeca desktop={desktop} />}
      stickyHeaderIndices={[0]}
      renderItem={({ item }) => <Linha item={item} desktop={desktop} />}
      style={styles.lista}
      initialNumToRender={24}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={carregando ? null : <Text style={styles.vazio}>Nenhum atestado aprovado encontrado.</Text>}
    />
  );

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
              <Text style={styles.titulo}>Lista de Atestados Aprovados</Text>
            </View>
            <Text style={styles.total}>Total : {visiveis.length}</Text>
          </View>
          <View style={styles.filtro}>
            <Dropdown
              value={turma}
              placeholder="Selecione a turma..."
              options={turmas.map((item) => ({ value: item, label: item }))}
              onChange={setTurma}
            />
          </View>
          <TextInput
            value={busca}
            onChangeText={setBusca}
            placeholder="Procurar por nome..."
            placeholderTextColor={colors.placeholder}
            style={styles.busca}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}

          <ListaHorizontal>
            <View style={[styles.tabela, styles.tabelaCheia]}>{listaDados}</View>
          </ListaHorizontal>
        </View>
      </View>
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
    fontFamily: fonts.sans,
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
  filtro: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 320,
  },
  busca: {
    fontFamily: fonts.sans,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 280,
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
  tabelaScroll: {
    flex: 1,
    alignSelf: 'stretch',
  },
  tabelaConteudo: {
    flexGrow: 1,
  },
  tabela: {
    flex: 1,
    width: '100%',
    minWidth: 0,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  tabelaCheia: {
    width: '100%',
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
  dNome: {
    flexGrow: 1.4,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  dEsporte: {
    flexGrow: 1.1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  dTurma: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  dMotivo: {
    flexGrow: 1.2,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingRight: 8,
  },
  dData: {
    flexGrow: 0.6,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    textAlign: 'center',
  },
  colNome: {
    width: 300,
    paddingRight: 8,
  },
  colEsporte: {
    width: 250,
    paddingRight: 8,
  },
  colTurma: {
    width: 280,
    paddingRight: 8,
  },
  colMotivo: {
    width: 180,
    paddingRight: 8,
  },
  colData: {
    width: 88,
    textAlign: 'center',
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
