import { StyleSheet } from 'react-native';
import type { ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    backButton: {
      paddingVertical: 6,
      marginBottom: 8,
    },
    backText: {
      color: colors.accent,
      fontSize: 15,
      fontWeight: '600',
    },
    title: {
      color: colors.textPrimary,
      fontSize: 24,
      fontWeight: 'bold',
    },
    description: {
      color: colors.textSecondary,
      fontSize: 14,
      marginTop: 4,
      marginBottom: 16,
    },
    loading: {
      marginTop: 40,
    },
    errorText: {
      color: colors.danger,
      fontSize: 14,
      textAlign: 'center',
      marginTop: 40,
    },
    statsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
    },
    statCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 14,
      width: '48.5%',
      marginBottom: 12,
    },
    statLabel: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '600',
      textTransform: 'uppercase',
    },
    statValue: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: 'bold',
      marginTop: 4,
    },
    actions: {
      marginTop: 4,
    },
    button: {
      backgroundColor: colors.accent,
      borderRadius: 16,
      paddingVertical: 14,
      alignItems: 'center',
      marginBottom: 10,
    },
    buttonDisabled: {
      opacity: 0.5,
    },
    buttonText: {
      color: '#ffffff',
      fontSize: 15,
      fontWeight: 'bold',
    },
    secondaryButton: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      paddingVertical: 14,
      alignItems: 'center',
      marginBottom: 10,
    },
    secondaryButtonText: {
      color: colors.textSecondary,
      fontSize: 15,
      fontWeight: '600',
    },
    deleteButton: {
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      backgroundColor: colors.dangerBg,
      borderRadius: 16,
      paddingVertical: 14,
      alignItems: 'center',
      marginBottom: 10,
    },
    deleteButtonText: {
      color: colors.danger,
      fontSize: 15,
      fontWeight: '600',
    },
  });
