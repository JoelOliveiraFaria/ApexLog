import React, { useMemo, type RefObject } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { createStyles } from './TabBar.styles';

export type TabName = 'live' | 'trips' | 'settings';

const TABS: { name: TabName; label: string }[] = [
  { name: 'live', label: 'Ao vivo' },
  { name: 'trips', label: 'Viagens' },
  { name: 'settings', label: 'Definições' },
];

interface TabBarProps {
  current: TabName;
  onChange: (tab: TabName) => void;
  /** Vista cujo conteúdo a barra desfoca (obrigatório no Android para o vidro ser verdadeiro). */
  blurTarget: RefObject<View | null>;
}

/** Cápsula de vidro flutuante: desfoca o que passa por baixo e realça o separador ativo. */
export function TabBar({ current, onChange, blurTarget }: TabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors, insets.bottom), [colors, insets.bottom]);

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.bar} accessibilityRole="tablist">
        <BlurView
          style={styles.blur}
          intensity={55}
          tint={colors.blurTint}
          blurTarget={blurTarget}
          blurMethod="dimezisBlurViewSdk31Plus"
        />
        {TABS.map((tab) => {
          const selected = tab.name === current;
          return (
            <Pressable
              key={tab.name}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => onChange(tab.name)}
              style={[styles.tab, selected && styles.tabSelected]}
            >
              <Text style={[styles.label, selected && styles.labelSelected]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
