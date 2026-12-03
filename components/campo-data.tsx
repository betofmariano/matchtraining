import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text } from 'react-native';

import { CalendarioMes } from '@/components/calendario-mes';
import { colors, fonts, radius } from '@/constants/theme';
import { dataDeIso, formatarDia, isoDeData, normalizarDia } from '@/utils/calendario';

type DateFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  largura?: number;
};

function limitePassado(): Date {
  return normalizarDia(new Date(2015, 0, 1));
}

function limiteFuturo(): Date {
  const hoje = new Date();
  return normalizarDia(new Date(hoje.getFullYear() + 2, 11, 31));
}

export function DateField({ label, value, onChange, largura = 180 }: DateFieldProps) {
  const [aberto, setAberto] = useState(false);
  const selecionada = dataDeIso(value);
  const exibicao = formatarDia(value);

  function confirmar(data: Date) {
    onChange(isoDeData(data));
    setAberto(false);
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[styles.campo, { width: largura }]}
        onPress={() => setAberto(true)}
      >
        <Text style={[styles.valor, !exibicao && styles.vazio]}>{exibicao || 'dd/mm/aaaa'}</Text>
      </Pressable>
      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
        <Pressable style={styles.fundo} onPress={() => setAberto(false)}>
          <Pressable style={styles.cartao} onPress={(event) => event.stopPropagation()}>
            <CalendarioMes
              valor={selecionada}
              minimo={limitePassado()}
              maximo={limiteFuturo()}
              onChange={confirmar}
              onLimpar={() => {
                onChange('');
                setAberto(false);
              }}
              onFechar={() => setAberto(false)}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  campo: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  valor: {
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.text,
  },
  vazio: {
    color: colors.placeholder,
  },
  fundo: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  cartao: {
    backgroundColor: '#FFFFFF',
    borderRadius: 4,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 4px 12px rgba(0, 0, 0, 0.12)' as const }
      : {
          shadowColor: '#000000',
          shadowOpacity: 0.12,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 6,
        }),
  },
});
