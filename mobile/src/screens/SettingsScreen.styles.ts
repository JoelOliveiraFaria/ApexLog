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
    section: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 16,
      marginBottom: 14,
    },
    sectionTitle: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '600',
      textTransform: 'uppercase',
      marginBottom: 8,
    },
    value: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '600',
    },
    hint: {
      color: colors.textMuted,
      fontSize: 12,
      marginTop: 4,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 6,
    },
    rowLabel: {
      color: colors.textPrimary,
      fontSize: 14,
      flexShrink: 1,
      paddingRight: 12,
    },
    dangerButton: {
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      backgroundColor: colors.dangerBg,
      borderRadius: 14,
      paddingVertical: 12,
      alignItems: 'center',
      marginTop: 10,
    },
    dangerButtonText: {
      color: colors.danger,
      fontSize: 14,
      fontWeight: '600',
    },
    disabled: {
      opacity: 0.4,
    },
  });
