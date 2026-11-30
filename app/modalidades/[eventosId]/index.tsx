import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { BarraProfessor } from '@/components/barra-professor';
import { colors, radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { getSafeMessage } from '@/services/api';
import { fetchEsportes, fetchEvento } from '@/services/matricula-service';
import type { Esporte, Evento } from '@/types/matricula';

const DESKTOP_WIDTH = 900;

export default function ModalidadesScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const desktop = width >= DESKTOP_WIDTH;
  const params = useLocalSearchParams<{ eventosId: string }>();
  const eventosId = Number(Array.isArray(params.eventosId) ? params.eventosId[0] : params.eventosId);
  const { ready } = useAuth();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [esportes, setEsportes] = useState<Esporte[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) {
      return;
    }

    if (!Number.isFinite(eventosId) || eventosId <= 0) {
      setErro('Evento inválido.');
      setCarregando(false);
      return;
    }

    let ativo = true;

    Promise.all([fetchEvento(eventosId), fetchEsportes(eventosId)])
      .then(([carregado, lista]) => {
        if (!ativo) {
          return;
        }

        setEvento(carregado);
        setEsportes([...lista].sort((a, b) => a.esporte.localeCompare(b.esporte, 'pt-BR')));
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
  }, [eventosId, ready]);

  return (
    <View style={styles.screen}>
      <BarraProfessor logoUrl={evento?.logoUrl} eventosId={eventosId} />
      <ScrollView contentContainerStyle={styles.page}>
        {carregando ? <ActivityIndicator color={colors.primary} /> : null}
        {erro ? <Text style={styles.erro}>{erro}</Text> : null}
        {!carregando && !erro && esportes.length === 0 ? (
          <Text style={styles.vazio}>Nenhuma modalidade encontrada.</Text>
        ) : null}
        <View style={styles.grade}>
          {esportes.map((item) => (
            <View key={item.id} style={[styles.celula, desktop ? styles.celulaDesktop : styles.celulaPhone]}>
              <Pressable
                accessibilityRole="button"
                style={({ hovered, pressed }) => [styles.botao, (hovered || pressed) && styles.botaoHover]}
                onPress={() =>
                  router.push({
                    pathname: '/modalidades/[eventosId]/[esportesId]',
                    params: { eventosId: String(eventosId), esportesId: String(item.id) },
                  })
                }
              >
                <Text style={styles.botaoTexto}>{item.esporte}</Text>
              </Pressable>
            </View>
          ))}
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
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  grade: {
    width: '100%',
    maxWidth: 1080,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  celula: {
    padding: 8,
  },
  celulaDesktop: {
    width: '25%',
  },
  celulaPhone: {
    width: '100%',
  },
  botao: {
    minHeight: 52,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoHover: {
    backgroundColor: colors.primaryHover,
  },
  botaoTexto: {
    color: colors.surface,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  vazio: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  erro: {
    color: colors.dangerText,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 12,
  },
});
