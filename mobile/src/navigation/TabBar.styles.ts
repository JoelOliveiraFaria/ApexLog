import { StyleSheet } from 'react-native';
import type { ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette, bottomInset: number) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingBottom: bottomInset,
    },
    tab: {
      flex: 1,
      alignItems: 'center',
      paddingTop: 10,
      paddingBottom: 12,
    },
    indicator: {
      height: 3,
      width: 28,
      borderRadius: 2,
      backgroundColor: 'transparent',
      marginBottom: 8,
    },
    indicatorActive: {
      backgroundColor: colors.accent,
    },
    label: {
      color: colors.textMuted,
      fontSize: 13,
      fontWeight: '600',
    },
    labelActive: {
      color: colors.accent,
    },
  });
