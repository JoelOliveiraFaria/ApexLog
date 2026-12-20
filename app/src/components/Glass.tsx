import React, { useMemo } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme';
import { createStyles } from './Glass.styles';

interface GlassProps {
  children: React.ReactNode;
  /** `panel` é o painel grande; `tile` o mais pequeno e menos redondo; `flat` não leva o reflexo (listas longas). */
  variant?: 'panel' | 'tile' | 'flat';
  /** Vidro mais denso, para o que tem de se ler melhor. */
  strong?: boolean;
  padded?: boolean;
}

/**
 * Painel de vidro fosco: preenchimento translúcido, aresta clara de 1px e um reflexo diagonal
 * de uma só cor (branco), sobre o fundo de campos de cor.
 */
export function Glass({ children, variant = 'panel', strong = false, padded = true }: GlassProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View
      style={[
        styles.base,
        variant === 'panel' ? styles.panel : styles.tile,
        strong && styles.strong,
        padded && styles.padded,
      ]}
    >
      {variant !== 'flat' && (
        <LinearGradient
          colors={[colors.sheenFrom, colors.sheenTo]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.7, y: 0.7 }}
          style={styles.sheen}
          pointerEvents="none"
        />
      )}
      {children}
    </View>
  );
}
