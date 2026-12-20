import { StyleSheet } from 'react-native';
import { fonts, radius, rule, size, space, type ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: space.sm,
    },
    label: {
      fontFamily: fonts.medium,
      fontSize: size.small,
      color: colors.inkSoft,
      flexShrink: 1,
      paddingRight: space.md,
    },
    controls: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    button: {
      width: 44,
      height: 44,
      borderRadius: radius.pill,
      borderWidth: rule.hair,
      borderColor: colors.glassBorder,
      backgroundColor: colors.glassStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonDisabled: {
      opacity: 0.4,
    },
    buttonText: {
      fontFamily: fonts.bold,
      fontSize: size.head,
      color: colors.ink,
      lineHeight: size.head + space.xs,
    },
    value: {
      fontFamily: fonts.heavy,
      fontSize: size.title,
      color: colors.ink,
      minWidth: 92,
      textAlign: 'center',
    },
  });
