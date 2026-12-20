import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { createStyles } from './Stepper.styles';

interface StepperProps {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}

/** Valor numérico com botões redondos de menos e mais, limitado a [min, max]. */
export function Stepper({ label, value, unit, min, max, step = 1, onChange }: StepperProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const canDecrease = value > min;
  const canIncrease = value < max;

  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.controls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Diminuir: ${label}`}
          accessibilityState={{ disabled: !canDecrease }}
          style={[styles.button, !canDecrease && styles.buttonDisabled]}
          disabled={!canDecrease}
          onPress={() => onChange(Math.max(min, value - step))}
        >
          <Text style={styles.buttonText}>-</Text>
        </Pressable>
        <Text style={styles.value}>
          {value} {unit}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Aumentar: ${label}`}
          accessibilityState={{ disabled: !canIncrease }}
          style={[styles.button, !canIncrease && styles.buttonDisabled]}
          disabled={!canIncrease}
          onPress={() => onChange(Math.min(max, value + step))}
        >
          <Text style={styles.buttonText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}
