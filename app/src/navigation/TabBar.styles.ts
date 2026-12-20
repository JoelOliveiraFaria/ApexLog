import { StyleSheet } from 'react-native';
import { fonts, radius, rule, size, space, type ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette, bottomInset: number) =>
  StyleSheet.create({
    wrap: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: space.xl,
      paddingBottom: bottomInset + space.md,
    },
    bar: {
      flexDirection: 'row',
      overflow: 'hidden',
      borderRadius: radius.pill,
      borderWidth: rule.hair,
      borderColor: colors.glassBorder,
      backgroundColor: colors.glass,
      padding: space.xs,
      shadowColor: colors.shadow,
      shadowOpacity: 0.2,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 10 },
    },
    blur: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    },
    tab: {
      flex: 1,
      minHeight: 52,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabSelected: {
      backgroundColor: colors.chip,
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
