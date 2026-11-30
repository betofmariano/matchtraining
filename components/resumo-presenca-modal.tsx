import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { DateField } from '@/components/date-field';
import { colors, fonts, radius } from '@/constants/theme';

function isoDia(data: Date) {
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');

  return `${data.getFullYear()}-${mes}-${dia}`;
}

export function primeiroDiaDoMes() {
  const agora = new Date();

  return isoDia(new Date(agora.getFullYear(), agora.getMonth(), 1));
}

export function hojeIso() {
  return isoDia(new Date());
}

export function ResumoPresencaModal({
  visible,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  onClose: () => void;
  onConfirm: (periodo: { dataInicial: string; dataFinal: string }) => void;
}) {
  const [dataInicial, setDataInicial] = useState(primeiroDiaDoMes);
  const [dataFinal, setDataFinal] = useState(hojeIso);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      return;
    }

    setDataInicial(primeiroDiaDoMes());
    setDataFinal(hojeIso());
    setErro(null);
  }, [visible]);

  function confirmar() {
    if (!dataInicial || !dataFinal) {
      setErro('Informe a data inicial e a data final.');
      return;
    }

    if (dataInicial > dataFinal) {
      setErro('A data inicial não pode ser depois da data final.');
      return;
    }

    onConfirm({ dataInicial, dataFinal });
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <Text style={styles.titulo}>Lista de frequencia por turma</Text>
          <View style={styles.datas}>
            <View style={styles.campo}>
              <Text style={styles.rotulo}>A partir de</Text>
              <DateField
                label="A partir de"
                value={dataInicial}
                onChange={(valor) => {
                  setDataInicial(valor);
                  setErro(null);
                }}
              />
            </View>
            <View style={styles.campo}>
              <Text style={styles.rotulo}>Até a data</Text>
              <DateField
                label="Até a data"
                value={dataFinal}
                onChange={(valor) => {
                  setDataFinal(valor);
                  setErro(null);
                }}
              />
            </View>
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
              style={({ hovered, pressed }) => [styles.confirmar, (hovered || pressed) && styles.confirmarHover]}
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
    maxWidth: 440,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 20,
    gap: 16,
  },
  titulo: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    textDecorationLine: 'underline',
  },
  datas: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 16,
  },
  campo: {
    alignItems: 'center',
    gap: 6,
  },
  rotulo: {
    fontFamily: fonts.sans,
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  erro: {
    color: colors.dangerText,
    textAlign: 'center',
  },
  acoes: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  cancelar: {
    minWidth: 120,
    backgroundColor: '#111111',
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelarHover: {
    backgroundColor: '#000000',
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
});
