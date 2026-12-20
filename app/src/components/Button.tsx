import React, { useMemo } from 'react';
import { Pressable, Text } from 'react-native';
import { useTheme } from '../theme';
import { createStyles } from './Button.styles';

interface ButtonProps {
  label: string;
  onPress: () => void;
  /** `primary` é a ação principal (azul-gelo cheio); `glass` a secundária; `danger` parar ou apagar. */
  variant?: 'primary' | 'glass' | 'danger';
  disabled?: boolean;
}

/** Botão com cantos suaves e 54px de altura (acima da área de toque mínima). */
export function Button({ label, onPress, variant = 'primary', disabled = false }: ButtonProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const variantStyle = variant === 'primary' ? styles.primary : variant === 'danger' ? styles.danger : styles.glass;
  const labelStyle = variant === 'glass' ? styles.labelGlass : styles.labelOnSolid;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, variantStyle, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Text style={[styles.label, labelStyle]}>{label}</Text>
    </Pressable>
  );
}
