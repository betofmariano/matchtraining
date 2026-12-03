import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { ConsultaMatricula } from '@/components/consulta-matricula';
import { MensagemEventoModal } from '@/components/mensagem-evento-modal';
import { TermoParticipacaoModal } from '@/components/termo-participacao-modal';
import { colors, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useGestorEsporte } from '@/hooks/use-gestor-esporte';
import { getSafeMessage } from '@/services/api';
import { fetchEvento } from '@/services/matricula-service';
import type { Evento } from '@/types/matricula';
import { avisoRetornoPendente, limparAvisoRetorno, marcarAvisoRetorno } from '@/utils/aviso-retorno';

export default function EventoScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    eventosId: string;
    consulta?: string;
    matricula?: string;
    socioAtleta?: string;
    aviso?: string;
  }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const matriculaConsulta = Array.isArray(params.matricula) ? params.matricula[0] : params.matricula;
  const consultaPorLink = (Array.isArray(params.consulta) ? params.consulta[0] : params.consulta) === '1';
  const socioAtletaConsulta = (Array.isArray(params.socioAtleta) ? params.socioAtleta[0] : params.socioAtleta) === '1';
  const avisoParam = Array.isArray(params.aviso) ? params.aviso[0] : params.aviso;

  const [evento, setEvento] = useState<Evento | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [consulta, setConsulta] = useState(false);
  const [termoAberto, setTermoAberto] = useState(false);
  const [avisoAberto, setAvisoAberto] = useState(false);
  const { user, ready } = useAuth();
  const { pronto: acessoPronto, somenteEsporte } = useGestorEsporte(eventosId);
  const mostrarGestao = Boolean(ready && user && acessoPronto && !somenteEsporte);

  useEffect(() => {
    if (!Number.isFinite(eventosId) || eventosId <= 0) {
      setError('Evento inválido.');
      setLoading(false);
      return;
    }

    let active = true;

    fetchEvento(eventosId)
      .then((carregado) => {
        if (!active) {
          return;
        }

        setEvento(carregado);
        if (!carregado) {
          setError('Evento não encontrado.');
        }
      })
      .catch((caught) => {
        if (active) {
          setError(getSafeMessage(caught));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [eventosId]);

  useFocusEffect(
    useCallback(() => {
      if (consulta || consultaPorLink || !Number.isFinite(eventosId)) {
        return;
      }

      const pendente = avisoParam === '1' || avisoRetornoPendente(eventosId);

      if (!pendente || !evento) {
        return;
      }

      limparAvisoRetorno();

      if (avisoParam === '1') {
        router.setParams({ aviso: '' });
      }

      setAvisoAberto(true);
    }, [avisoParam, consulta, consultaPorLink, evento, eventosId, router]),
  );

  function abrirMatricula() {
    if (!evento) {
      return;
    }

    marcarAvisoRetorno(evento.id);
    router.push({
      pathname: '/matricula/[eventosId]',
      params: { eventosId: String(evento.id) },
    });
  }

  function fecharConsulta() {
    if (consultaPorLink) {
      router.back();
      return;
    }

    setConsulta(false);
    setAvisoAberto(true);
  }

  if ((consulta || consultaPorLink) && evento) {
    return (
      <ConsultaMatricula
        eventosId={evento.id}
        logoUrl={evento.logoUrl}
        matriculaInicial={consultaPorLink ? matriculaConsulta : undefined}
        socioAtletaInicial={socioAtletaConsulta}
        ocultarEnvios={Boolean(ready && user) || consultaPorLink}
        onHome={() => router.push('/')}
        onFechar={fecharConsulta}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Ir para a página inicial"
          onPress={() => router.push('/')}
        >
          {evento?.logoUrl ? (
            <Image source={{ uri: evento.logoUrl }} style={styles.logo} resizeMode="contain" />
          ) : (
            <View style={styles.logo} />
          )}
        </Pressable>
        <View style={styles.headerActions}>
          <Pressable
            accessibilityRole="button"
            style={({ hovered, pressed }) => [styles.headerButton, (hovered || pressed) && styles.headerButtonHover]}
            onPress={() =>
              router.push({
                pathname: '/modalidades/[eventosId]',
                params: { eventosId: String(evento?.id ?? eventosId) },
              })
            }
          >
            <Text style={styles.headerButtonText}>Modalidades</Text>
          </Pressable>
          {mostrarGestao ? (
            <Pressable
              accessibilityRole="button"
              style={({ hovered, pressed }) => [styles.headerButton, (hovered || pressed) && styles.headerButtonHover]}
              onPress={() =>
                router.push({
                  pathname: '/gestao/[eventosId]',
                  params: { eventosId: String(evento?.id ?? eventosId) },
                })
              }
            >
              <Text style={styles.headerButtonText}>Gestão</Text>
            </Pressable>
          ) : null}
          {ready && !user ? (
            <View style={styles.headerButton}>
              <Text style={styles.headerButtonText}>Atestados</Text>
            </View>
          ) : null}
          <CabecalhoUsuario empurrar={false} onVoltar={() => router.push('/')} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.page}>
        {loading ? <ActivityIndicator color={colors.primary} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {evento ? (
          <View style={styles.content}>
            {evento.bannerUrl ? (
              <Image source={{ uri: evento.bannerUrl }} style={styles.banner} resizeMode="contain" />
            ) : null}

            <Pressable
              accessibilityRole="button"
              style={({ hovered, pressed }) => [styles.primaryButton, (hovered || pressed) && styles.primaryHover]}
              onPress={abrirMatricula}
            >
              <Text style={styles.primaryText}>Matrículas Sócios</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              style={({ hovered, pressed }) => [styles.primaryButton, (hovered || pressed) && styles.primaryHover]}
              onPress={() => setConsulta(true)}
            >
              <Text style={styles.primaryText}>Consulta Matrícula</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              style={({ hovered, pressed }) => [styles.primaryButton, (hovered || pressed) && styles.primaryHover]}
              onPress={() => setTermoAberto(true)}
            >
              <Text style={styles.primaryText}>Ver Regulamento</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={({ hovered, pressed }) => [styles.primaryButton, (hovered || pressed) && styles.primaryHover]}
              onPress={() =>
                router.push({
                  pathname: '/grade-horarios/[eventosId]',
                  params: { eventosId: String(evento.id) },
                })
              }
            >
              <Text style={styles.primaryText}>Quadro Horário</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
      {evento ? (
        <TermoParticipacaoModal visivel={termoAberto} evento={evento} onFechar={() => setTermoAberto(false)} />
      ) : null}
      <MensagemEventoModal visivel={avisoAberto} onFechar={() => setAvisoAberto(false)} />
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
    justifyContent: 'space-between',
    gap: 12,
  },
  logo: {
    width: 44,
    height: 44,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
  },
  headerButton: {
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  headerButtonHover: {
    backgroundColor: colors.primaryHover,
    borderColor: colors.primaryHover,
  },
  headerButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  page: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  content: {
    width: '100%',
    maxWidth: 520,
    alignItems: 'center',
    gap: 14,
  },
  banner: {
    width: '100%',
    maxWidth: 360,
    height: 220,
  },
  primaryButton: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 22,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryHover: {
    backgroundColor: colors.primaryHover,
    borderColor: colors.primaryHover,
  },
  primaryText: {
    color: colors.surface,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  error: {
    color: colors.dangerText,
    fontSize: 16,
    textAlign: 'center',
  },
});
