import { StyleSheet } from 'react-native';
import { fonts, radius, rule, size, space, type ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    button: {
      minHeight: 54,
      borderRadius: radius.control,
      borderWidth: rule.hair,
      paddingHorizontal: space.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primary: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    glass: {
      backgroundColor: colors.glassStrong,
      borderColor: colors.glassBorder,
    },
    danger: {
      backgroundColor: colors.danger,
      borderColor: colors.danger,
    },
    pressed: {
      opacity: 0.8,
    },
    disabled: {
      opacity: 0.45,
    },
    label: {
      fontFamily: fonts.bold,
      fontSize: size.body,
    },
    labelOnSolid: {
      color: colors.accentInk,
    },
    labelGlass: {
      color: colors.ink,
    },
  });
