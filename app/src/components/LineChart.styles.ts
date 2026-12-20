import { StyleSheet } from 'react-native';
import type { ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    container: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 14,
      marginBottom: 12,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      marginBottom: 8,
    },
    title: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '600',
      textTransform: 'uppercase',
    },
    peak: {
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: '700',
    },
    plot: {
      height: 110,
    },
    empty: {
      color: colors.placeholder,
      fontSize: 13,
      textAlign: 'center',
      paddingVertical: 36,
    },
    axis: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 4,
    },
    axisLabel: {
      color: colors.textMuted,
      fontSize: 10,
    },
  });
