import { createElement, useState, type CSSProperties } from 'react';
import { StyleSheet, Text, View } from 'react-native';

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
  const [focused, setFocused] = useState(false);
  const selectStyle: CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    backgroundColor: focused ? colors.primarySoft : colors.surface,
    border: `1px solid ${focused ? colors.primary : colors.border}`,
    borderRadius: radius.md,
    padding: '12px',
    fontSize: 16,
    color: disabled ? colors.textMuted : colors.text,
    fontFamily: '"Open Sans", sans-serif',
    outline: focused ? `2px solid ${colors.primary}` : 'none',
    outlineOffset: 2,
  };

  return (
    <View style={styles.field}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      {createElement(
        'select',
        {
          value,
          disabled,
          'aria-label': label || placeholder,
          onFocus: () => setFocused(true),
          onBlur: () => setFocused(false),
          onChange: (event: Event) => {
            const target = event.target as HTMLSelectElement | null;
            onChange(target?.value ?? '');
          },
          style: selectStyle,
        },
        createElement('option', { value: '', hidden: true }, placeholder),
        createElement('option', { value: '' }, '\u00a0'),
        ...options.map((option) =>
          createElement('option', { key: option.value, value: option.value }, option.label),
        ),
      )}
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
});
