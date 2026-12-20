import { StyleSheet } from 'react-native';
import { fonts, size, space, type ColorPalette } from './src/theme';

export const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    root: {
      flex: 1,
    },
    target: {
      flex: 1,
    },
    content: {
      flex: 1,
    },
    loading: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    header: {
      marginBottom: space.lg,
    },
    title: {
      fontFamily: fonts.heavy,
      fontSize: size.display,
      color: colors.ink,
    },
    description: {
      fontFamily: fonts.medium,
      fontSize: size.small,
      color: colors.muted,
      marginTop: space.xs,
    },
  });
