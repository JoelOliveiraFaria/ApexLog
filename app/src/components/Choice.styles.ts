import { StyleSheet } from 'react-native';
import { fonts, radius, rule, size, space, type ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      backgroundColor: colors.glassStrong,
      borderWidth: rule.hair,
      borderColor: colors.glassBorder,
      borderRadius: radius.pill,
      padding: space.xs,
    },
    cell: {
      flex: 1,
      minHeight: 44,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: space.sm,
    },
    cellSelected: {
      backgroundColor: colors.chip,
      shadowColor: colors.shadow,
      shadowOpacity: 0.18,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
    },
    label: {
      fontFamily: fonts.medium,
      fontSize: size.small,
      color: colors.muted,
    },
    labelSelected: {
      fontFamily: fonts.heavy,
      color: colors.ink,
    },
  });
