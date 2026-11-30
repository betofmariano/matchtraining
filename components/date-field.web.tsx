import { createElement, useState, type CSSProperties } from 'react';

import { colors, fonts, radius } from '@/constants/theme';

type DateFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

export function DateField({ label, value, onChange }: DateFieldProps) {
  const [focused, setFocused] = useState(false);
  const inputStyle: CSSProperties = {
    width: 180,
    boxSizing: 'border-box',
    backgroundColor: focused ? colors.primarySoft : colors.surface,
    border: `1px solid ${focused ? colors.primary : colors.border}`,
    borderRadius: radius.md,
    padding: '10px 12px',
    fontSize: 16,
    color: colors.text,
    fontFamily: fonts.sans,
    colorScheme: 'light',
    outline: focused ? `2px solid ${colors.primary}` : 'none',
    outlineOffset: 2,
  };

  return createElement('input', {
    type: 'date',
    value,
    'aria-label': label,
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    onChange: (event: Event) => {
      const target = event.target as HTMLInputElement | null;
      onChange(target?.value ?? '');
    },
    style: inputStyle,
  });
}
