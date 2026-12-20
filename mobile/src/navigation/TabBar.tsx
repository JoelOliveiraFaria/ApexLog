import React, { useMemo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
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
}

export function TabBar({ current, onChange }: TabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors, insets.bottom), [colors, insets.bottom]);

  return (
    <View style={styles.bar}>
      {TABS.map((tab) => {
        const active = tab.name === current;
        return (
          <TouchableOpacity key={tab.name} style={styles.tab} onPress={() => onChange(tab.name)}>
            <View style={[styles.indicator, active && styles.indicatorActive]} />
            <Text style={[styles.label, active && styles.labelActive]}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
