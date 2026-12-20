import React, { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createStyles } from './Screen.styles';

interface ScreenProps {
  children: React.ReactNode;
}

/**
 * Conteúdo de um ecrã por cima do fundo de vidro: margem para a barra de estado em cima e para a
 * barra flutuante em baixo (a app desenha por baixo das barras do sistema).
 */
export function Screen({ children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(insets.top, insets.bottom), [insets.top, insets.bottom]);

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {children}
      </ScrollView>
    </View>
  );
}
