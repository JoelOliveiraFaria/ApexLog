import { StyleSheet } from 'react-native';
import type { ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    header: {
      marginBottom: 16,
    },
    title: {
      fontSize: 26,
      fontWeight: 'bold',
      color: colors.textPrimary,
      letterSpacing: 1,
    },
    subtitle: {
      color: colors.accent,
    },
    description: {
      color: colors.textSecondary,
      fontSize: 14,
      marginTop: 4,
    },
    list: {
      paddingBottom: 16,
    },
    card: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 16,
      marginBottom: 12,
    },
    cardDate: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: 'bold',
    },
    cardStats: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 10,
    },
    stat: {
      flex: 1,
    },
    statLabel: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '600',
      textTransform: 'uppercase',
    },
    statValue: {
      color: colors.textSecondary,
      fontSize: 14,
      fontWeight: '600',
      marginTop: 2,
    },
    empty: {
      color: colors.placeholder,
      textAlign: 'center',
      marginTop: 60,
      fontSize: 14,
      paddingHorizontal: 20,
    },
  });
