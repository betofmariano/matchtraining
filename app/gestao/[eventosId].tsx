import Feather from '@expo/vector-icons/Feather';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { AdicionarGestorModal } from '@/components/adicionar-gestor-modal';
import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { IconeRelatorio } from '@/components/icone-relatorio';
import { ConvidarGestorModal } from '@/components/convidar-gestor-modal';
import { MapaFrequenciaModal } from '@/components/mapa-frequencia-modal';
import { ResumoPresencaModal } from '@/components/resumo-presenca-modal';
import { colors, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import { fetchEvento } from '@/services/matricula-service';
import type { Evento } from '@/types/matricula';
import { criarConviteGestor } from '@/services/convites';
import { enviarConviteWzap } from '@/services/wzap';
import { urlCadastroGestor } from '@/utils/convite';

const ITENS = [
  { id: 'modalidades', label: 'Cadastro de Modalidades', icone: 'pasta' },
  { id: 'turmas', label: 'Cadastro de Turmas', icone: 'pasta' },
  { id: 'horarios', label: 'Cadastro de Horários', icone: 'pasta' },
  { id: 'gestor', label: 'Convidar Gestor pelo WhatsApp', icone: 'whatsapp' },
  { id: 'adicionar-gestor', label: 'Adicionar Gestor', icone: 'mais' },
  { id: 'lista-turmas', label: 'Lista de Turmas', icone: 'relatorio' },
  { id: 'lista-horarios', label: 'Lista de Horários', icone: 'relatorio' },
] as const;

const DESKTOP_WIDTH = 900;

const RELATORIOS = [
  { id: 'titulares', label: 'Lista de Titulares', pathname: '/gestao/relatorios/titulares/[eventosId]', icone: 'relatorio' },
  {
    id: 'inscritos',
    label: 'Lista de Titulares / Inscritos',
    pathname: '/gestao/relatorios/inscritos/[eventosId]',
    icone: 'relatorio',
  },
  {
    id: 'modalidades',
    label: 'Lista de Inscritos / Modalidades',
    pathname: '/gestao/relatorios/modalidades/[eventosId]',
    icone: 'relatorio',
  },
  { id: 'espera', label: 'Lista de Espera', pathname: '/gestao/relatorios/espera/[eventosId]', icone: 'relatorio' },
  { id: 'alunos', label: 'Lista de Alunos', pathname: '/gestao/relatorios/alunos/[eventosId]', icone: 'relatorio' },
  { id: 'aulas', label: 'Lista de Aulas', pathname: '/gestao/relatorios/aulas/[eventosId]', icone: 'relatorio' },
  { id: 'gestores', label: 'Lista de Gestores', pathname: '/gestao/relatorios/gestores/[eventosId]', icone: 'relatorio' },
] as const;

const ATESTADOS = [
  {
    id: 'atestados',
    label: 'Lista de Atestados Enviados',
    pathname: '/gestao/relatorios/atestados/[eventosId]',
    icone: 'relatorio',
  },
  {
    id: 'atestados-aprovados',
    label: 'Lista de Atestados Aprovados',
    pathname: '/gestao/relatorios/atestados-aprovados/[eventosId]',
    icone: 'relatorio',
  },
  {
    id: 'justificativas',
    label: 'Lista de Justificativas Enviadas',
    pathname: '/gestao/relatorios/justificativas/[eventosId]',
    icone: 'relatorio',
  },
  {
    id: 'justificativas-aprovadas',
    label: 'Lista de Justificativas Aprovadas',
    pathname: '/gestao/relatorios/justificativas-aprovadas/[eventosId]',
    icone: 'relatorio',
  },
] as const;

export default function GestaoScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const { width } = useWindowDimensions();
  const desktop = width >= DESKTOP_WIDTH;
  const { user, ready } = useAuth();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [conviteAberto, setConviteAberto] = useState(false);
  const [adicionarAberto, setAdicionarAberto] = useState(false);
  const [linkCadastro, setLinkCadastro] = useState<string | null>(null);
  const [avisoConvite, setAvisoConvite] = useState<string | null>(null);
  const [avisoGestor, setAvisoGestor] = useState<string | null>(null);
  const [mapaAberto, setMapaAberto] = useState(false);
  const [presencaAberta, setPresencaAberta] = useState(false);

  useEffect(() => {
    if (!ready) {
      return;
    }

    if (!user) {
      router.replace('/login');
    }
  }, [ready, router, user]);

  useEffect(() => {
    if (!Number.isFinite(eventosId) || eventosId <= 0) {
      setErro('Evento inválido.');
      return;
    }

    let ativo = true;

    fetchEvento(eventosId)
      .then((carregado) => {
        if (ativo) {
          setEvento(carregado);
        }
      })
      .catch((caught) => {
        if (ativo) {
          setErro(getSafeMessage(caught));
        }
      });

    return () => {
      ativo = false;
    };
  }, [eventosId]);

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
        <Text style={styles.titulo}>Gestão</Text>
        <CabecalhoUsuario
          onVoltar={() => router.push({ pathname: '/evento/[eventosId]', params: { eventosId: String(eventosId) } })}
        />
      </View>

      <ScrollView contentContainerStyle={styles.page}>
        {!ready ? <ActivityIndicator color={colors.primary} /> : null}
        {erro ? <Text style={styles.erro}>{erro}</Text> : null}
        {avisoGestor ? <Text style={styles.avisoGestor}>{avisoGestor}</Text> : null}
        {linkCadastro ? (
          <View style={styles.convite}>
            <Text style={styles.conviteTexto}>
              {avisoConvite ?? 'WhatsApp aberto com o link do cadastro.'}
            </Text>
            <Text selectable style={styles.conviteLink}>
              {linkCadastro}
            </Text>
          </View>
        ) : null}
        {ready && user ? (
          <View style={desktop ? styles.colunasDesktop : styles.colunas}>
            <View style={desktop ? styles.colunaDesktop : styles.coluna}>
              {ITENS.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  style={({ hovered, pressed }) => [styles.botao, (hovered || pressed) && styles.botaoHover]}
                  onPress={() => {
                    if (item.id === 'gestor') {
                      setLinkCadastro(null);
                      setAvisoConvite(null);
                      setConviteAberto(true);
                      return;
                    }

                    if (item.id === 'adicionar-gestor') {
                      setAvisoGestor(null);
                      setAdicionarAberto(true);
                      return;
                    }

                    const pathname =
                      item.id === 'modalidades'
                        ? '/gestao/modalidades/[eventosId]'
                        : item.id === 'turmas'
                          ? '/gestao/turmas/[eventosId]'
                          : item.id === 'lista-turmas'
                            ? '/gestao/lista-turmas/[eventosId]'
                            : item.id === 'horarios'
                              ? '/gestao/horarios/[eventosId]'
                              : item.id === 'lista-horarios'
                                ? '/gestao/lista-horarios/[eventosId]'
                                : null;

                    if (!pathname) {
                      return;
                    }

                    router.push({ pathname, params: { eventosId: String(eventosId) } });
                  }}
                >
                  {item.icone === 'relatorio' ? (
                    <IconeRelatorio cor={colors.surface} />
                  ) : item.icone === 'pasta' ? (
                    <Ionicons name="folder-open-outline" size={22} color={colors.surface} />
                  ) : item.icone === 'whatsapp' ? (
                    <Ionicons name="logo-whatsapp" size={22} color={colors.surface} />
                  ) : (
                    <Feather name="plus-circle" size={22} color={colors.surface} />
                  )}
                  <Text style={styles.botaoTexto}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={desktop ? styles.colunaDesktop : styles.coluna}>
              {RELATORIOS.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  style={({ hovered, pressed }) => [styles.botao, (hovered || pressed) && styles.botaoHover]}
                  onPress={() =>
                    router.push({
                      pathname: item.pathname,
                      params: { eventosId: String(eventosId) },
                    })
                  }
                >
                  <IconeRelatorio cor={colors.surface} />
                  <Text style={styles.botaoTexto}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={desktop ? styles.colunaDesktop : styles.coluna}>
              <Pressable
                accessibilityRole="button"
                style={({ hovered, pressed }) => [styles.botao, (hovered || pressed) && styles.botaoHover]}
                onPress={() => setMapaAberto(true)}
              >
                <IconeRelatorio cor={colors.surface} />
                <Text style={styles.botaoTexto}>Mapa de Frequência</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                style={({ hovered, pressed }) => [styles.botao, (hovered || pressed) && styles.botaoHover]}
                onPress={() => setPresencaAberta(true)}
              >
                <IconeRelatorio cor={colors.surface} />
                <Text style={styles.botaoTexto}>Lista Presença por Turma</Text>
              </Pressable>
              {ATESTADOS.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  style={({ hovered, pressed }) => [styles.botao, (hovered || pressed) && styles.botaoHover]}
                  onPress={() =>
                    router.push({
                      pathname: item.pathname,
                      params: { eventosId: String(eventosId) },
                    })
                  }
                >
                  <IconeRelatorio cor={colors.surface} />
                  <Text style={styles.botaoTexto}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
      <MapaFrequenciaModal
        visible={mapaAberto}
        eventosId={eventosId}
        onClose={() => setMapaAberto(false)}
        onConfirm={(escolha) => {
          setMapaAberto(false);
          router.push({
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
      <ResumoPresencaModal
        visible={presencaAberta}
        onClose={() => setPresencaAberta(false)}
        onConfirm={(periodo) => {
          setPresencaAberta(false);
          router.push({
            pathname: '/gestao/relatorios/presenca-turmas/[eventosId]',
            params: {
              eventosId: String(eventosId),
              dataInicial: periodo.dataInicial,
              dataFinal: periodo.dataFinal,
            },
          });
        }}
      />
      <AdicionarGestorModal
        visible={adicionarAberto}
        eventosId={eventosId}
        onClose={() => setAdicionarAberto(false)}
        onAdded={(mensagem) => {
          setAvisoGestor(mensagem);
          setAdicionarAberto(false);
        }}
      />
      <ConvidarGestorModal
        visible={conviteAberto}
        onClose={() => setConviteAberto(false)}
        onInvite={async (telefoneLimpo) => {
          if (!user) {
            throw new Error('Sessão expirada. Faça login novamente.');
          }

          const convite = await criarConviteGestor({
            telefone: telefoneLimpo,
            usersId: user.id,
          });
          const cadastro = urlCadastroGestor(convite.token);
          await enviarConviteWzap(telefoneLimpo, convite.token);
          setLinkCadastro(cadastro);
          setAvisoConvite('Convite enviado pelo WhatsApp.');
          setConviteAberto(false);
        }}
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
  titulo: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  page: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  colunas: {
    width: '100%',
    maxWidth: 420,
    gap: 12,
  },
  colunasDesktop: {
    width: '100%',
    maxWidth: 1320,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  coluna: {
    width: '100%',
    gap: 12,
  },
  colunaDesktop: {
    flex: 1,
    gap: 12,
  },
  botao: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  botaoHover: {
    backgroundColor: colors.primaryHover,
  },
  botaoTexto: {
    flex: 1,
    color: colors.surface,
    fontSize: 18,
    fontWeight: '700',
  },
  erro: {
    color: colors.dangerText,
    textAlign: 'center',
    marginBottom: 12,
  },
  avisoGestor: {
    width: '100%',
    maxWidth: 420,
    color: colors.successText,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
    textAlign: 'center',
  },
  convite: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 16,
    gap: 8,
  },
  conviteTexto: {
    color: colors.successText,
    fontSize: 14,
    lineHeight: 20,
  },
  conviteLink: {
    color: colors.primary,
    fontSize: 14,
  },
});
