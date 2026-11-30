import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/constants/theme';

export type DropdownOption = {
  value: string;
  label: string;
};

type DropdownProps = {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
  placeholder: string;
  disabled?: boolean;
};

export function Dropdown({ label, value, onChange, options, placeholder, disabled }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  function escolher(next: string) {
    onChange(next);
    setOpen(false);
  }

  return (
    <View style={styles.field}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label || placeholder}
        disabled={disabled}
        style={({ hovered, pressed }) => [
          styles.input,
          (hovered || pressed) && !disabled && styles.inputFocus,
          disabled && styles.disabled,
        ]}
        onPress={() => setOpen(true)}
      >
        <Text style={selected ? styles.value : styles.placeholder}>{selected?.label ?? placeholder}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View style={styles.sheet}>
            <ScrollView>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Limpar seleção"
                style={({ hovered }) => [styles.option, hovered && styles.optionHover]}
                onPress={() => escolher('')}
              >
                <Text style={styles.value}>{'\u00a0'}</Text>
              </Pressable>
              {options.map((option) => {
                const ativo = option.value === value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="button"
                    style={({ hovered }) => [styles.option, (hovered || ativo) && styles.optionHover]}
                    onPress={() => escolher(option.value)}
                  >
                    <Text style={styles.value}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 6,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  inputFocus: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  disabled: {
    opacity: 0.5,
  },
  value: {
    fontFamily: '"Open Sans", sans-serif',
    fontSize: 16,
    color: colors.text,
  },
  placeholder: {
    fontFamily: '"Open Sans", sans-serif',
    fontSize: 16,
    color: colors.placeholder,
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: 24,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: '70%',
    overflow: 'hidden',
  },
  option: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  optionHover: {
    backgroundColor: colors.primarySoft,
  },
});
