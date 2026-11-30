import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { DateField } from '@/components/date-field';
import { Dropdown } from '@/components/dropdown';
import { colors, fonts, radius } from '@/constants/theme';
import { getSafeMessage } from '@/services/api';
import { fetchEsportes, fetchTurmas } from '@/services/matricula-service';
import type { Esporte, Turma } from '@/types/matricula';

function primeiroDiaDoMes() {
  const agora = new Date();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');

  return `${agora.getFullYear()}-${mes}-01`;
}

export function MapaFrequenciaModal({
  visible,
  eventosId,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  eventosId: number;
  onClose: () => void;
  onConfirm: (escolha: { turmaId: number; dataInicio: string; modalidade: string; turma: string }) => void;
}) {
  const [esportes, setEsportes] = useState<Esporte[]>([]);
  const [turmas, setTurmas] = useState<Turma[]>([]);
  const [esporteId, setEsporteId] = useState('');
  const [turmaId, setTurmaId] = useState('');
  const [dataInicio, setDataInicio] = useState(primeiroDiaDoMes);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      return;
    }

    setEsporteId('');
    setTurmaId('');
    setDataInicio(primeiroDiaDoMes());
    setErro(null);
    setCarregando(true);

    Promise.all([fetchEsportes(eventosId), fetchTurmas(eventosId)])
      .then(([esportesCarregados, turmasCarregadas]) => {
        setEsportes(esportesCarregados);
        setTurmas(turmasCarregadas);
      })
      .catch((caught) => setErro(getSafeMessage(caught)))
      .finally(() => setCarregando(false));
  }, [eventosId, visible]);

  const turmasDaModalidade = useMemo(() => {
    const id = Number(esporteId);

    return turmas
      .filter((item) => item.esportes_id === id && item.turma.trim())
      .sort((a, b) => a.turma.localeCompare(b.turma, 'pt-BR'));
  }, [esporteId, turmas]);

  function confirmar() {
    const esporte = esportes.find((item) => String(item.id) === esporteId);
    const turma = turmasDaModalidade.find((item) => String(item.id) === turmaId);

    if (!esporte || !turma || !dataInicio) {
      setErro('Selecione a modalidade, a turma e a data.');
      return;
    }

    onConfirm({
      turmaId: turma.id,
      dataInicio,
      modalidade: esporte.esporte,
      turma: turma.turma,
    });
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <Text style={styles.titulo}>Mapa de frequência</Text>
          {carregando ? <ActivityIndicator color={colors.primary} /> : null}
          <Dropdown
            value={esporteId}
            placeholder="Selecione a modalidade"
            options={esportes.map((item) => ({ value: String(item.id), label: item.esporte }))}
            onChange={(valor) => {
              setEsporteId(valor);
              setTurmaId('');
              setErro(null);
            }}
          />
          <Dropdown
            value={turmaId}
            placeholder="Selecione a turma..."
            disabled={!esporteId}
            options={turmasDaModalidade.map((item) => ({ value: String(item.id), label: item.turma }))}
            onChange={(valor) => {
              setTurmaId(valor);
              setErro(null);
            }}
          />
          <Text style={styles.partir}>A partir de</Text>
          <View style={styles.data}>
            <DateField
              label="A partir de"
              value={dataInicio}
              onChange={(valor) => {
                setDataInicio(valor);
                setErro(null);
              }}
            />
          </View>
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}
          <View style={styles.acoes}>
            <Pressable
              accessibilityRole="button"
              style={({ hovered, pressed }) => [styles.cancelar, (hovered || pressed) && styles.cancelarHover]}
              onPress={onClose}
            >
              <Text style={styles.cancelarTexto}>Cancelar</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={carregando}
              style={({ hovered, pressed }) => [
                styles.confirmar,
                (hovered || pressed) && styles.confirmarHover,
                carregando && styles.desabilitado,
              ]}
              onPress={confirmar}
            >
              <Text style={styles.confirmarTexto}>Confirmar</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modal: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 20,
    gap: 12,
  },
  titulo: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  partir: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 4,
  },
  data: {
    alignItems: 'center',
  },
  erro: {
    color: colors.dangerText,
    textAlign: 'center',
  },
  acoes: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginTop: 4,
  },
  cancelar: {
    minWidth: 120,
    backgroundColor: '#9CA3AF',
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelarHover: {
    backgroundColor: '#6B7280',
  },
  cancelarTexto: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  confirmar: {
    minWidth: 120,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmarHover: {
    backgroundColor: colors.primaryHover,
  },
  confirmarTexto: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  desabilitado: {
    opacity: 0.5,
  },
});
