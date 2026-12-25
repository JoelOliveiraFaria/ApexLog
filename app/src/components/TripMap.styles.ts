import { StyleSheet } from 'react-native';
import { fonts, radius, size, space, type ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette, insetTop: number, insetBottom: number) =>
  StyleSheet.create({
    preview: {
      width: '100%',
      aspectRatio: 1.1,
      borderRadius: radius.tile,
      overflow: 'hidden',
      backgroundColor: colors.glassStrong,
    },
    fill: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    },
    hint: {
      marginTop: space.sm,
      fontFamily: fonts.regular,
      fontSize: size.small,
      color: colors.muted,
    },
    fullScreen: {
      flex: 1,
      paddingTop: insetTop,
      backgroundColor: colors.accentInk,
    },
    fullMap: {
      flex: 1,
    },
    closeBar: {
      paddingHorizontal: space.lg,
      paddingTop: space.md,
      paddingBottom: insetBottom + space.md,
    },
  });
