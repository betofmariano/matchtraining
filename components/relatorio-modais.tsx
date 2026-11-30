import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Dropdown } from '@/components/dropdown';
import { colors, radius } from '@/constants/theme';
import type { Esporte, Turma } from '@/types/matricula';

type RegistroTurma = {
  esportes_id: number;
  turmas_id: number;
  esporte: string;
  turma: string;
  eventos_id: number;
};

export function EditarTurmaModal({
  registro,
  titulo,
  esportes,
  turmas,
  erro,
  salvando,
  onClose,
  onSave,
}: {
  registro: RegistroTurma | null;
  titulo: string;
  esportes: Esporte[];
  turmas: Turma[];
  erro: string | null;
  salvando: boolean;
  onClose: () => void;
  onSave: (esporte: Esporte, turma: Turma) => void;
}) {
  const [esporteId, setEsporteId] = useState('');
  const [turmaId, setTurmaId] = useState('');

  useEffect(() => {
    setEsporteId(registro ? String(registro.esportes_id || '') : '');
    setTurmaId(registro ? String(registro.turmas_id || '') : '');
  }, [registro]);

  const turmasDaEdicao = useMemo(() => {
    const escolhidas = esporteId ? turmas.filter((item) => item.esportes_id === Number(esporteId)) : [];

    if (
      registro &&
      esporteId === String(registro.esportes_id) &&
      registro.turmas_id &&
      !escolhidas.some((item) => item.id === registro.turmas_id)
    ) {
      return [
        {
          id: registro.turmas_id,
          turma: registro.turma,
          esportes_id: registro.esportes_id,
          eventos_id: registro.eventos_id,
          inscricaoLiberada: true,
          listaEspera: false,
          observacao: '',
          esporte: registro.esporte,
          created_at: null,
        },
        ...escolhidas,
      ];
    }

    return escolhidas;
  }, [esporteId, registro, turmas]);

  return (
    <Modal visible={registro != null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <Text style={styles.modalTitulo}>Editar</Text>
          <Text style={styles.aviso}>{titulo}</Text>
          <Dropdown
            label="Esporte"
            value={esporteId}
            placeholder="Selecione a Modalidade"
            options={esportes.map((item) => ({ value: String(item.id), label: item.esporte }))}
            onChange={(valor) => {
              setEsporteId(valor);
              setTurmaId('');
            }}
          />
          <Dropdown
            label="Turma"
            value={turmaId}
            placeholder="Selecione a turma..."
            disabled={!esporteId}
            options={turmasDaEdicao.map((item) => ({ value: String(item.id), label: item.turma }))}
            onChange={setTurmaId}
          />
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}
          <View style={styles.modalAcoes}>
            <Pressable
              accessibilityRole="button"
              style={({ hovered, pressed }) => [styles.outline, (hovered || pressed) && styles.outlineHover]}
              onPress={onClose}
            >
              <Text style={styles.outlineTexto}>Cancelar</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={!esporteId || !turmaId || salvando}
              style={({ hovered, pressed }) => [
                styles.confirmar,
                (hovered || pressed) && styles.confirmarHover,
                (!esporteId || !turmaId || salvando) && styles.desabilitado,
              ]}
              onPress={() => {
                const esporte = esportes.find((item) => item.id === Number(esporteId));
                const turma = turmasDaEdicao.find((item) => item.id === Number(turmaId));

                if (esporte && turma) {
                  onSave(esporte, turma);
                }
              }}
            >
              <Text style={styles.confirmarTexto}>{salvando ? 'Salvando...' : 'Salvar'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function ExcluirRegistroModal({
  aberto,
  mensagem,
  erro,
  salvando,
  onClose,
  onConfirm,
}: {
  aberto: boolean;
  mensagem: string;
  erro: string | null;
  salvando: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal visible={aberto} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <Text style={styles.modalTitulo}>Excluir</Text>
          <Text style={styles.aviso}>{mensagem}</Text>
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}
          <View style={styles.modalAcoes}>
            <Pressable
              accessibilityRole="button"
              style={({ hovered, pressed }) => [styles.outline, (hovered || pressed) && styles.outlineHover]}
              onPress={onClose}
            >
              <Text style={styles.outlineTexto}>Cancelar</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={salvando}
              style={({ hovered, pressed }) => [
                styles.perigo,
                (hovered || pressed) && styles.perigoHover,
                salvando && styles.desabilitado,
              ]}
              onPress={onConfirm}
            >
              <Text style={styles.confirmarTexto}>{salvando ? 'Excluindo...' : 'Excluir'}</Text>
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
    maxWidth: 480,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 12,
  },
  modalTitulo: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  aviso: {
    color: colors.text,
    fontSize: 16,
    textAlign: 'center',
  },
  erro: {
    color: colors.dangerText,
    textAlign: 'center',
  },
  modalAcoes: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  outline: {
    minWidth: 120,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  outlineHover: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  outlineTexto: {
    color: colors.text,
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
  perigo: {
    minWidth: 120,
    backgroundColor: colors.danger,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  perigoHover: {
    backgroundColor: colors.dangerText,
  },
  desabilitado: {
    opacity: 0.5,
  },
});
