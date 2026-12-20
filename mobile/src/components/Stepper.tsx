import React, { useMemo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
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

/** Valor numérico com botões − e +, limitado a [min, max]. */
export function Stepper({ label, value, unit, min, max, step = 1, onChange }: StepperProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const canDecrease = value > min;
  const canIncrease = value < max;

  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.controls}>
        <TouchableOpacity
          style={[styles.button, !canDecrease && styles.buttonDisabled]}
          disabled={!canDecrease}
          onPress={() => onChange(Math.max(min, value - step))}
        >
          <Text style={styles.buttonText}>−</Text>
        </TouchableOpacity>
        <Text style={styles.value}>
          {value} {unit}
        </Text>
        <TouchableOpacity
          style={[styles.button, !canIncrease && styles.buttonDisabled]}
          disabled={!canIncrease}
          onPress={() => onChange(Math.min(max, value + step))}
        >
          <Text style={styles.buttonText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
