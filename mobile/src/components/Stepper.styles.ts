import { StyleSheet } from 'react-native';
import type { ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 8,
    },
    label: {
      color: colors.textPrimary,
      fontSize: 14,
      flexShrink: 1,
      paddingRight: 12,
    },
    controls: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    button: {
      width: 36,
      height: 36,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.input,
    },
    buttonDisabled: {
      opacity: 0.35,
    },
    buttonText: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: '600',
      lineHeight: 22,
    },
    value: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '700',
      minWidth: 74,
      textAlign: 'center',
    },
  });
