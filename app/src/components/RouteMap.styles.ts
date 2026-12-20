import { StyleSheet } from 'react-native';
import { fonts, radius, size, space, type ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    frame: {
      width: '100%',
      aspectRatio: 1.1,
      borderRadius: radius.tile,
      overflow: 'hidden',
      backgroundColor: colors.glassStrong,
    },
    attribution: {
      position: 'absolute',
      right: space.sm,
      bottom: space.xs,
      fontFamily: fonts.regular,
      fontSize: size.caption,
      color: colors.inkSoft,
    },
    empty: {
      fontFamily: fonts.regular,
      fontSize: size.small,
      lineHeight: size.small + space.sm,
      color: colors.muted,
    },
  });
