import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { SiteHeader } from '@/components/site-header';
import { colors, radius } from '@/constants/theme';
import { getSafeMessage } from '@/services/api';
import { fetchEventos } from '@/services/matricula-service';
import type { Evento } from '@/types/matricula';

const fundoCelular = require('@/assets/fundo-celular.jpg');
const fundoDesktop = require('@/assets/fundo-desktop.jpg');

const DESKTOP_WIDTH = 900;

function inscricoesAbertas(evento: Evento): boolean {
  return evento.inscricaoSite && evento.ativo && !evento.encerrado;
}

export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const desktop = width >= DESKTOP_WIDTH;
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetchEventos()
      .then((lista) => {
        if (active) {
          setEventos(lista.filter(inscricoesAbertas));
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
  }, []);

  return (
    <View style={styles.screen}>
      <SiteHeader />
      <ImageBackground
        source={desktop ? fundoDesktop : fundoCelular}
        style={styles.hero}
        imageStyle={styles.heroImage}
        resizeMode="cover"
      >
        <ScrollView contentContainerStyle={styles.heroContent}>
          <View style={[styles.panel, desktop && styles.panelDesktop]}>
            <Text style={[styles.title, desktop && styles.titleDesktop]}>Match Training</Text>
            <Text style={[styles.lead, desktop && styles.leadDesktop]}>
              Simplifique o agendamento, controle a presença e otimize a experiência dos alunos e
              professores com o Match Training, a plataforma completa para gestão esportiva dos
              treinamentos do seu clube ou escola.
            </Text>

            {loading ? <ActivityIndicator color={colors.primary} style={styles.loader} /> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {!loading && !error && eventos.length === 0 ? (
              <Text style={styles.empty}>Nenhuma inscrição aberta no momento.</Text>
            ) : null}

            {!loading && !error && eventos.length > 0 ? (
              <View style={styles.inscriptions}>
                {eventos.map((evento) => (
                  <Pressable
                    key={evento.id}
                    accessibilityRole="button"
                    style={({ hovered, pressed }) => [
                      styles.eventButton,
                      (hovered || pressed) && styles.eventButtonHover,
                    ]}
                    onPress={() =>
                      router.push({
                        pathname: '/evento/[eventosId]',
                        params: { eventosId: String(evento.id) },
                      })
                    }
                  >
                    <Text style={styles.eventButtonText}>{evento.evento || evento.nomeLocal}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        </ScrollView>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.page,
  },
  hero: {
    flex: 1,
    width: '100%',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingTop: 80,
    paddingBottom: 36,
  },
  panel: {
    width: '100%',
    maxWidth: 640,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 20,
    paddingVertical: 24,
    gap: 16,
    alignItems: 'center',
  },
  panelDesktop: {
    maxWidth: 760,
    paddingHorizontal: 36,
    paddingVertical: 32,
  },
  title: {
    color: colors.text,
    fontSize: 36,
    fontWeight: '800',
    textAlign: 'center',
  },
  titleDesktop: {
    fontSize: 56,
  },
  lead: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 24,
    textAlign: 'center',
  },
  leadDesktop: {
    fontSize: 20,
    lineHeight: 30,
  },
  loader: {
    marginTop: 8,
  },
  error: {
    color: colors.dangerText,
    fontSize: 16,
    textAlign: 'center',
  },
  empty: {
    color: colors.textMuted,
    fontSize: 16,
    textAlign: 'center',
  },
  inscriptions: {
    width: '100%',
    alignItems: 'stretch',
    gap: 12,
    paddingTop: 8,
  },
  eventButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: 'center',
  },
  eventButtonHover: {
    backgroundColor: colors.primaryHover,
    borderColor: colors.primaryHover,
  },
  eventButtonText: {
    color: colors.surface,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
});
