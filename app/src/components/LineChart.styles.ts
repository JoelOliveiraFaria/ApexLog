import { StyleSheet } from 'react-native';
import { fonts, size, space, type ColorPalette } from '../theme';

export const PLOT_HEIGHT = 120;

export const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    wrap: {
      marginBottom: space.md,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      marginBottom: space.sm,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: size.small,
      color: colors.inkSoft,
    },
    peak: {
      fontFamily: fonts.heavy,
      fontSize: size.small,
      color: colors.ink,
    },
    plot: {
      height: PLOT_HEIGHT,
    },
    empty: {
      fontFamily: fonts.regular,
      fontSize: size.small,
      color: colors.muted,
      paddingVertical: space.xl,
    },
    axis: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: space.xs,
    },
    axisLabel: {
      fontFamily: fonts.regular,
      fontSize: size.caption,
      color: colors.muted,
    },
  });
