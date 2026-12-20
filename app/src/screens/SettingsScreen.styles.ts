import { StyleSheet } from 'react-native';
import { fonts, size, space, type ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    header: {
      marginBottom: space.lg,
    },
    title: {
      fontFamily: fonts.heavy,
      fontSize: size.display,
      color: colors.ink,
    },
    group: {
      marginBottom: space.md,
    },
    groupTitle: {
      fontFamily: fonts.heavy,
      fontSize: size.title,
      color: colors.ink,
      marginBottom: space.md,
    },
    value: {
      fontFamily: fonts.bold,
      fontSize: size.body,
      color: colors.ink,
    },
    hint: {
      fontFamily: fonts.regular,
      fontSize: size.small,
      lineHeight: size.small + space.sm,
      color: colors.muted,
      marginTop: space.sm,
    },
    field: {
      marginBottom: space.sm,
    },
    action: {
      marginTop: space.md,
    },
  });
