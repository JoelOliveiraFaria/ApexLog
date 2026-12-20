import React, { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { createStyles } from './Screen.styles';

interface ScreenProps {
  children: React.ReactNode;
  /** Se false, o conteúdo não faz scroll (por exemplo, quando o filho é uma FlatList). */
  scroll?: boolean;
}

/** Fundo do tema com margem para a barra de estado (a app desenha por baixo das barras do sistema). */
export function Screen({ children, scroll = true }: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors, insets.top), [colors, insets.top]);

  if (!scroll) {
    return <View style={styles.container}>{children}</View>;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {children}
    </ScrollView>
  );
}
