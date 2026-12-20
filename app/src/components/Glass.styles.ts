import { StyleSheet } from 'react-native';
import { radius, rule, space, type ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    base: {
      overflow: 'hidden',
      borderWidth: rule.hair,
      borderColor: colors.glassBorder,
      backgroundColor: colors.glass,
      shadowColor: colors.shadow,
      shadowOpacity: 0.16,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 12 },
    },
    panel: {
      borderRadius: radius.panel,
    },
    tile: {
      borderRadius: radius.tile,
    },
    strong: {
      backgroundColor: colors.glassStrong,
    },
    padded: {
      padding: space.lg,
    },
    sheen: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    },
  });
